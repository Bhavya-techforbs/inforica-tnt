import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db";
import { signToken } from "@/lib/auth";
import { exchangeCodeForTokens, parseMicrosoftIdToken } from "@/lib/microsoft-sso";

function buildSubdomainRedirect(request: NextRequest, slug: string, path: string) {
  const host = request.headers.get("host") || "";
  const isLocalhost = host.includes("localhost") || host.includes("127.0.0.1");

  if (isLocalhost) {
    const port = host.split(":")[1] ? `:${host.split(":")[1]}` : "";
    return `http://${slug}.localhost${port}${path}`;
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "timentrace.com";
  return `https://${slug}.${rootDomain}${path}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  return handleMicrosoftCallback(request, {
    code: searchParams.get("code"),
    state: searchParams.get("state"),
    error: searchParams.get("error"),
    errorDescription: searchParams.get("error_description"),
  });
}

export async function POST(request: NextRequest) {
  let code: string | null = null;
  let state: string | null = null;
  let error: string | null = null;
  let errorDescription: string | null = null;

  try {
    const contentType = request.headers.get("content-type") || "";
    if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const formData = await request.formData();
      code = formData.get("code") as string | null;
      state = formData.get("state") as string | null;
      error = formData.get("error") as string | null;
      errorDescription = formData.get("error_description") as string | null;
    } else if (contentType.includes("application/json")) {
      const json = await request.json();
      code = json.code || null;
      state = json.state || null;
      error = json.error || null;
      errorDescription = json.error_description || null;
    }
  } catch (e) {
    console.error("Failed to parse POST body in Microsoft callback:", e);
  }

  const { searchParams } = new URL(request.url);
  return handleMicrosoftCallback(request, {
    code: code || searchParams.get("code"),
    state: state || searchParams.get("state"),
    error: error || searchParams.get("error"),
    errorDescription: errorDescription || searchParams.get("error_description"),
  });
}

async function handleMicrosoftCallback(
  request: NextRequest,
  params: {
    code: string | null;
    state: string | null;
    error: string | null;
    errorDescription: string | null;
  }
) {
  const { code, state, error, errorDescription } = params;

  // Check for Microsoft OAuth errors
  if (error) {
    console.error("Microsoft OAuth error received:", error, errorDescription);
    return NextResponse.redirect(
      new URL(`/?error=oauth_error&message=${encodeURIComponent(errorDescription || error)}`, request.url)
    );
  }

  const storedState = request.cookies.get("ms_sso_state")?.value;

  let slug = "";
  let isStateValid = false;

  try {
    if (state) {
      const parsedState = JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
      slug = (parsedState.slug || "").toLowerCase().trim();

      // Check 1: Direct cookie match
      const isCookieMatch = Boolean(storedState && state === storedState);

      // Check 2: Cryptographic HMAC signature check (valid for 15 minutes)
      const secret = process.env.JWT_SECRET || "timey-secure-jwt-secret-key-123456";
      const expectedSig = crypto
        .createHmac("sha256", secret)
        .update(`${parsedState.slug}:${parsedState.nonce}:${parsedState.timestamp}:${parsedState.setupToken || ""}`)
        .digest("hex");
      const isSignatureValid = Boolean(parsedState.sig && parsedState.sig === expectedSig);
      const isNotExpired = Date.now() - (parsedState.timestamp || 0) < 15 * 60 * 1000;

      if (isCookieMatch || (isSignatureValid && isNotExpired)) {
        isStateValid = true;
      }
    }
  } catch (err) {
    console.error("Failed to parse OAuth state:", err);
    return NextResponse.redirect(new URL("/?error=invalid_state", request.url));
  }

  // Anti-CSRF verification
  if (!code || !state || !isStateValid) {
    console.error("OAuth state mismatch or missing code.");
    return NextResponse.redirect(
      new URL("/?error=state_mismatch&message=Authentication+request+expired+or+invalid.", request.url)
    );
  }

  if (!slug) {
    return NextResponse.redirect(new URL("/?error=missing_organization", request.url));
  }

  try {
    // 1. Exchange authorization code for tokens
    const { idToken } = await exchangeCodeForTokens(code);

    // 2. Extract user claims from Microsoft ID Token
    const claims = parseMicrosoftIdToken(idToken);
    const { tid, oid, email, name, givenName, familyName } = claims;

    if (!email || !tid) {
      console.error("Missing email or tenant ID in Microsoft claims:", claims);
      return NextResponse.redirect(
        new URL(`/?error=missing_claims&message=Could+not+retrieve+email+from+Microsoft+account.`, request.url)
      );
    }

    // 3. Find Organization by Slug
    const org = await prisma.organization.findUnique({
      where: { slug },
    });

    if (!org) {
      return NextResponse.redirect(
        new URL(`/?error=org_not_found&message=Organization+workspace+not+found.`, request.url)
      );
    }

    // 4. Verify or Link Microsoft Tenant ID
    if (org.microsoftTenantId) {
      // Tenant is already bound: Ensure user belongs to this exact Microsoft Tenant
      if (org.microsoftTenantId !== tid) {
        console.warn(`Tenant mismatch: user tid=${tid}, org microsoftTenantId=${org.microsoftTenantId}`);
        const redirectUrl = buildSubdomainRedirect(
          request,
          slug,
          `/?error=tenant_mismatch&message=This+Microsoft+account+does+not+belong+to+the+${encodeURIComponent(org.name)}+organization.`
        );
        return NextResponse.redirect(redirectUrl);
      }
    } else {
      // First-time connection: link this Microsoft tenant to the organization
      const emailDomain = email.includes("@") ? email.split("@")[1] : null;
      await prisma.organization.update({
        where: { id: org.id },
        data: {
          microsoftTenantId: tid,
          domain: org.domain || emailDomain,
        },
      });
    }

    // 5. Find or Auto-Provision Employee (Just-in-Time or Invited)
    let parsedState: any = {};
    try {
      parsedState = JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
    } catch {}

    let employee: any = null;

    // Check if user is completing an invitation with setupToken
    if (parsedState.setupToken) {
      const invitedEmp = await prisma.employee.findUnique({
        where: { setupToken: parsedState.setupToken },
      });
      if (invitedEmp) {
        employee = await prisma.employee.update({
          where: { id: invitedEmp.id },
          data: {
            email: email,
            organizationId: org.id,
            microsoftOid: oid,
            authProvider: "MICROSOFT",
            setupToken: null,
            setupTokenExpires: null,
          },
        });
      }
    }

    if (!employee) {
      employee = await prisma.employee.findUnique({
        where: { email },
      });
    }

    if (employee) {
      // Verify employee doesn't belong to another organization
      if (employee.organizationId && employee.organizationId !== org.id && employee.role !== "super_admin") {
        const redirectUrl = buildSubdomainRedirect(
          request,
          slug,
          `/?error=org_conflict&message=This+account+is+already+registered+under+another+organization.`
        );
        return NextResponse.redirect(redirectUrl);
      }

      // Link to organization and mark as Microsoft auth
      employee = await prisma.employee.update({
        where: { id: employee.id },
        data: {
          organizationId: org.id,
          microsoftOid: oid,
          authProvider: "MICROSOFT",
        },
      });
    } else {
      // Just-in-Time (JIT) Auto-Provisioning: Create Employee with zero manual admin work
      let defaultDept = await prisma.department.findFirst({
        where: { organizationId: org.id },
      });

      if (!defaultDept) {
        defaultDept = await prisma.department.create({
          data: {
            name: "General",
            description: "Default Department",
            organizationId: org.id,
          },
        });
      }

      const randomPassword = crypto.randomBytes(32).toString("hex");
      const hashedPassword = await bcrypt.hash(randomPassword, 10);

      const parsedFirstName = givenName || name.split(" ")[0] || "User";
      const parsedLastName = familyName || name.split(" ").slice(1).join(" ") || "";

      employee = await prisma.employee.create({
        data: {
          firstName: parsedFirstName,
          lastName: parsedLastName,
          email,
          password: hashedPassword,
          role: "employee",
          organizationId: org.id,
          departmentId: defaultDept.id,
          department: defaultDept.name,
          workType: "standard",
          billingType: "monthly",
          authProvider: "MICROSOFT",
          microsoftOid: oid,
        },
      });
    }

    // 6. Sign TimeTrace Session JWT
    const token = await signToken({
      id: employee.id,
      email: employee.email,
      role: employee.role,
      name: `${employee.firstName} ${employee.lastName}`.trim(),
      organizationId: org.id,
      organizationSlug: org.slug,
    });

    // 7. Determine Destination URL
    const roles = (employee.role || "").toLowerCase().split(",").map((r: string) => r.trim());
    let destinationPath = "/employee";
    if (roles.includes("admin") || roles.includes("teamlead")) {
      destinationPath = "/admin";
    } else if (roles.includes("client")) {
      destinationPath = "/client";
    }

    if (parsedState.returnTo) {
      destinationPath = parsedState.returnTo;
    }

    // Redirect to subdomain via /api/auth/sso-success to reliably set the cookie on the subdomain
    const handoffPath = `/api/auth/sso-success?token=${encodeURIComponent(token)}&dest=${encodeURIComponent(destinationPath)}`;
    const targetUrl = buildSubdomainRedirect(request, slug, handoffPath);
    const response = NextResponse.redirect(targetUrl);

    // Also set on root domain for super-admins or shared access
    response.cookies.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365 * 1, // 1 year persistent session
      path: "/",
    });

    response.cookies.delete("ms_sso_state");

    return response;
  } catch (err: any) {
    console.error("Microsoft SSO callback failed:", err);
    const redirectUrl = buildSubdomainRedirect(
      request,
      slug,
      `/?error=sso_failed&message=${encodeURIComponent(err.message || "Authentication failed")}`
    );
    return NextResponse.redirect(redirectUrl);
  }
}

