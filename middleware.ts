import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function getEdgeCorsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get("origin")?.trim().replace(/\/+$/, "");
  if (!origin) return {};

  const allowed = (process.env.APP_CORS_ALLOWED_ORIGINS || "")
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter((entry) => entry.length > 0 && entry !== "*");

  if (!allowed.includes(origin)) return {};

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Vault-Reveal-Confirm",
    "Access-Control-Expose-Headers": "set-auth-token, Content-Disposition",
    Vary: "Origin",
  };
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Handle CORS preflight for /api/v1/master/* without cookie gating (supports Bearer tokens)
  if (pathname.startsWith("/api/v1/master/")) {
    if (request.method === "OPTIONS") {
      return new NextResponse(null, {
        status: 204,
        headers: getEdgeCorsHeaders(request),
      });
    }
    return NextResponse.next();
  }

  // Handle /master and /master/*
  if (pathname === "/master" || pathname.startsWith("/master/")) {
    // 1. Never intercept or loop on the login page in edge middleware.
    // Database validity check is handled by the Server Component in app/(admin)/master/login/page.tsx.
    if (pathname === "/master/login") {
      return NextResponse.next();
    }

    const sessionToken =
      request.cookies.get("__Secure-better-auth.session_token")?.value ||
      request.cookies.get("better-auth.session_token")?.value;

    // 2. If no session cookie exists at all, redirect to /master/login
    if (!sessionToken) {
      const loginUrl = new URL("/master/login", request.url);
      if (pathname !== "/master" && pathname !== "/master/overview") {
        loginUrl.searchParams.set("redirect", pathname);
      }
      return NextResponse.redirect(loginUrl);
    }

    // 3. If session cookie exists and visiting root /master, redirect to /master/overview
    if (pathname === "/master") {
      return NextResponse.redirect(new URL("/master/overview", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/master", "/master/:path*", "/api/v1/master/:path*"],
};
