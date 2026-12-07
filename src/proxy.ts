import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { getTenantSlugFromHost } from "@/lib/tenant";

const secret = new TextEncoder().encode(
    process.env.JWT_SECRET || "timey-secure-jwt-secret-key-123456"
);

async function verifyToken(token: string) {
    try {
        const { payload } = await jwtVerify(token, secret);
        return payload;
    } catch (error) {
        console.error("Token verification failed:", error);
        return null;
    }
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const token = request.cookies.get("auth_token")?.value;

    // Subdomain / Tenant extraction
    const host = request.headers.get("host");
    const tenantSlug = getTenantSlugFromHost(host);

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-tenant-slug", tenantSlug || "");
    requestHeaders.set("x-is-subdomain", tenantSlug ? "true" : "false");
    requestHeaders.set("x-current-host", host || "");

    // Helper for NextResponse.next with injected headers
    const nextWithHeaders = () => NextResponse.next({
        request: {
            headers: requestHeaders,
        },
    });

    // If user is already logged in and tries to access login page, redirect to dashboard
    const isExplicitLogout = request.nextUrl.searchParams.get("logout") === "true";
    if (pathname === "/" && token && !isExplicitLogout) {
        const payload = await verifyToken(token);
        if (payload) {
            const roles = (payload.role as string || "").toLowerCase().split(",").map(r => r.trim());
            const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
            const isAdmin = roles.includes("admin") || roles.includes("teamlead") || roles.some(r => r.includes("admin"));
            if (isSuperAdmin) {
                return NextResponse.redirect(new URL("/superadmin", request.url));
            }
            if (isAdmin) {
                return NextResponse.redirect(new URL("/admin", request.url));
            }
            if (roles.includes("client")) {
                return NextResponse.redirect(new URL("/client", request.url));
            }
            return NextResponse.redirect(new URL("/employee", request.url));
        } else {
            // Invalid/stale token: clear it and allow access to login page
            const response = nextWithHeaders();
            response.cookies.delete("auth_token");
            return response;
        }
    }

    if (isExplicitLogout) {
        const response = nextWithHeaders();
        response.cookies.delete("auth_token");
        return response;
    }

    // Allow public pages and static files (with tenant headers injected)
    if (
        pathname === "/" ||
        pathname === "/register-org" ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/_next") ||
        pathname.includes(".")
    ) {
        return nextWithHeaders();
    }

    if (!token) {
        return NextResponse.redirect(new URL("/", request.url));
    }

    try {
        const { payload } = await jwtVerify(token, secret);
        const roles = (payload.role as string || "").toLowerCase().split(",").map(r => r.trim());
        const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
        const isAdmin = isSuperAdmin || roles.includes("admin") || roles.includes("teamlead") || roles.some(r => r.includes("admin"));
        const isClient = roles.includes("client");
        const isEmployee = roles.includes("employee");

        console.log(`Middleware Trace: path=${pathname}, roles=${roles.join(",")}`);

        // SuperAdmin portal access
        if (pathname.startsWith("/superadmin")) {
            if (isSuperAdmin) {
                return nextWithHeaders();
            }
            console.log(`Middleware Denied SuperAdmin: roles=${roles.join(",")}, path=${pathname}`);
            if (isAdmin) {
                return NextResponse.redirect(new URL("/admin", request.url));
            }
            if (isClient) {
                return NextResponse.redirect(new URL("/client", request.url));
            }
            return NextResponse.redirect(new URL("/employee", request.url));
        }

        // Admin/TeamLead access
        if (pathname === "/admin") {
            if (isSuperAdmin) {
                return NextResponse.redirect(new URL("/superadmin", request.url));
            }
        }
        if (pathname.startsWith("/admin")) {
            if (isAdmin) {
                return nextWithHeaders();
            }
            console.log(`Middleware Denied Admin: roles=${roles.join(",")}, path=${pathname}`);
            if (isClient) {
                return NextResponse.redirect(new URL("/client", request.url));
            }
            return NextResponse.redirect(new URL("/employee", request.url));
        }

        // Client access
        if (pathname.startsWith("/client")) {
            if (isClient || isAdmin) {
                return nextWithHeaders();
            }
            console.log(`Middleware Denied Client: roles=${roles.join(",")}, path=${pathname}`);
            return NextResponse.redirect(new URL("/", request.url));
        }

        // Employee access
        if (pathname.startsWith("/employee")) {
            if (isEmployee || isAdmin) {
                return nextWithHeaders();
            }
            console.log(`Middleware Denied Employee: roles=${roles.join(",")}, path=${pathname}`);
            if (isClient) {
                return NextResponse.redirect(new URL("/client", request.url));
            }
            return NextResponse.redirect(new URL("/", request.url));
        }

        return nextWithHeaders();
    } catch (error) {
        console.error("Middleware Error:", error);
        const response = NextResponse.redirect(new URL("/", request.url));
        response.cookies.delete("auth_token");
        return response;
    }
}

export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
    ],
};
