import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import { buildMicrosoftAuthorizeUrl, getMicrosoftConfig } from "@/lib/microsoft-sso";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slugFromParam = searchParams.get("slug");
  const slugFromHeader = request.headers.get("x-tenant-slug");
  const slug = (slugFromParam || slugFromHeader || "").trim().toLowerCase();

  if (!slug) {
    return NextResponse.redirect(new URL("/?error=missing_organization", request.url));
  }

  const { clientId } = getMicrosoftConfig();
  if (!clientId) {
    return NextResponse.redirect(
      new URL(`/?error=sso_not_configured&message=Microsoft+SSO+is+not+configured+in+environment.`, request.url)
    );
  }

  const setupToken = searchParams.get("setupToken") || "";
  const returnTo = searchParams.get("returnTo") || "";

  // Create state payload with anti-CSRF nonce, organization slug, and cryptographic HMAC
  const nonce = crypto.randomBytes(16).toString("hex");
  const timestamp = Date.now();
  const secret = process.env.JWT_SECRET || "timey-secure-jwt-secret-key-123456";
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${slug}:${nonce}:${timestamp}:${setupToken}`)
    .digest("hex");

  const statePayload = {
    slug,
    nonce,
    timestamp,
    setupToken: setupToken || undefined,
    returnTo: returnTo || undefined,
    sig: signature,
  };

  const encodedState = Buffer.from(JSON.stringify(statePayload)).toString("base64url");
  const authorizeUrl = buildMicrosoftAuthorizeUrl(encodedState);

  const response = NextResponse.redirect(authorizeUrl);

  // Store state in HTTP-only cookie for CSRF verification in callback
  response.cookies.set("ms_sso_state", encodedState, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 10, // 10 minutes
    path: "/",
  });

  return response;
}

