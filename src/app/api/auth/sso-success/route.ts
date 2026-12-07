import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");
  const dest = searchParams.get("dest") || "/";

  if (!token) {
    return NextResponse.redirect(new URL("/?error=missing_token", request.url));
  }

  const payload = await verifyToken(token);
  if (!payload) {
    return NextResponse.redirect(new URL("/?error=invalid_token", request.url));
  }

  // Safe redirect path validation (only allow relative paths like /admin, /employee)
  const safeDest = dest.startsWith("/") ? dest : `/${dest}`;
  const response = NextResponse.redirect(new URL(safeDest, request.url));

  // Determine cookie domain: in production, share across *.timentrace.com
  const host = request.headers.get("host") || "";
  const isProduction = process.env.NODE_ENV === "production";
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "timentrace.com";

  let cookieDomain: string | undefined = undefined;
  if (isProduction && host.endsWith(rootDomain)) {
    cookieDomain = `.${rootDomain}`;
  }

  response.cookies.set("auth_token", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365 * 1, // 1 year persistent session
    path: "/",
    domain: cookieDomain,
  });

  return response;
}

