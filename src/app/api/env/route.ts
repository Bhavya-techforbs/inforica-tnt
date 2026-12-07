import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getSafeUrl(value?: string | null) {
  const fallbackUrl = "http://localhost:3001";
  const cleanValue = value && value.trim() !== "" ? value.trim() : fallbackUrl;

  try {
    return new URL(cleanValue).toString().replace(/\/$/, "");
  } catch {
    return fallbackUrl;
  }
}

export async function GET() {
  const appUrl = getSafeUrl(
    process.env.NEXT_PUBLIC_APP_URL ||
      process.env.EXT_PUBLIC_APP_URL ||
      process.env.APP_URL ||
      process.env.NEXTAUTH_URL
  );

  return NextResponse.json({
    success: true,
    appUrl,
    origin: new URL(appUrl).origin,
    uploadDir: process.env.UPLOAD_DIR || "/uploads",
    nodeEnv: process.env.NODE_ENV || "unknown",
    databaseUrlSet: Boolean(process.env.DATABASE_URL),
    jwtSecretSet: Boolean(process.env.JWT_SECRET),
    emailHostSet: Boolean(process.env.EMAIL_HOST),
  });
}
