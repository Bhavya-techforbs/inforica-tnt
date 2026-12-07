import { headers } from "next/headers";
import prisma from "@/lib/db";

export const RESERVED_SLUGS = new Set([
  "www",
  "api",
  "admin-portal",
  "app",
  "mail",
  "auth",
  "support",
  "test",
  "login",
  "signup",
  "register",
  "register-org",
  "status",
  "super-admin",
]);

/**
 * Extracts the tenant slug from the Host header.
 * Handles production (e.g. techforbs.timentrace.com -> techforbs)
 * and local dev (e.g. techforbs.localhost:3000 -> techforbs).
 * Returns null for root domains (timentrace.com, localhost).
 */
export function getTenantSlugFromHost(hostHeader: string | null): string | null {
  if (!hostHeader) return null;

  // Remove port if present (e.g. "techforbs.localhost:3000" -> "techforbs.localhost")
  const host = hostHeader.split(":")[0].toLowerCase().trim();

  // Standard root hosts
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "timentrace.com" ||
    host === "www.timentrace.com"
  ) {
    return null;
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase().trim();
  if (rootDomain && (host === rootDomain || host === `www.${rootDomain}`)) {
    return null;
  }

  // Local development subdomain: *.localhost
  if (host.endsWith(".localhost")) {
    const slug = host.slice(0, -".localhost".length);
    if (!slug || RESERVED_SLUGS.has(slug)) return null;
    return slug;
  }

  // Production subdomain: *.timentrace.com
  if (host.endsWith(".timentrace.com")) {
    const slug = host.slice(0, -".timentrace.com".length);
    if (!slug || RESERVED_SLUGS.has(slug)) return null;
    return slug;
  }

  // Configured root domain subdomain: *.[rootDomain]
  if (rootDomain && host.endsWith(`.${rootDomain}`)) {
    const slug = host.slice(0, -(`.${rootDomain}`.length));
    if (!slug || RESERVED_SLUGS.has(slug)) return null;
    return slug;
  }

  return null;
}

/**
 * Fetches active organization details by slug.
 */
export async function getOrganizationBySlug(slug: string) {
  try {
    const org = await prisma.organization.findUnique({
      where: { slug: slug.toLowerCase() },
      select: {
        id: true,
        name: true,
        slug: true,
        domain: true,
        microsoftTenantId: true,
        googleDomain: true,
        logoUrl: true,
        status: true,
      },
    });
    return org;
  } catch (error) {
    console.error("Error fetching organization by slug:", error);
    return null;
  }
}

/**
 * Reads the tenant slug injected into request headers by middleware.
 */
export async function getCurrentTenantSlug(): Promise<string | null> {
  try {
    const headerList = await headers();
    return headerList.get("x-tenant-slug") || null;
  } catch {
    return null;
  }
}

/**
 * Retrieves the full organization context for the current request.
 */
export async function getCurrentOrganization() {
  const slug = await getCurrentTenantSlug();
  if (!slug) return null;
  return await getOrganizationBySlug(slug);
}

