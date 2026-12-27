import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "aranya-organics-dev-jwt-secret-change-in-production"
);

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host = req.headers.get("host") || "";
  const isPort4000 =
    host.endsWith(":4000") || req.headers.get("x-admin-gateway") === "4000";

  // Block Admin UI and Admin APIs on any port other than 4000
  if (
    (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) &&
    !isPort4000
  ) {
    return new NextResponse("Not Found — Admin is only accessible on port 4000", {
      status: 404,
    });
  }

  // If already signed in, never show /login — redirect to /admin (port 4000) or /account
  if (pathname === "/login") {
    const token = req.cookies.get("aranya_session")?.value;
    if (token) {
      try {
        const { payload } = await jwtVerify(token, SECRET);
        const role = String(payload.role || "");
        const nextParam = req.nextUrl.searchParams.get("next");
        if (nextParam && nextParam.startsWith("/")) {
          if (!nextParam.startsWith("/admin") || isPort4000) {
            return NextResponse.redirect(new URL(nextParam, req.url));
          }
        }
        if (isPort4000 && ["ADMIN", "MANAGER", "STAFF"].includes(role)) {
          return NextResponse.redirect(new URL("/admin", req.url));
        }
        return NextResponse.redirect(new URL("/account", req.url));
      } catch {
        // invalid/expired token, allow /login
      }
    }
    return NextResponse.next();
  }

  // Enforce Admin JWT auth on /admin/*
  if (pathname.startsWith("/admin")) {
    const token = req.cookies.get("aranya_session")?.value;
    if (!token) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    try {
      const { payload } = await jwtVerify(token, SECRET);
      const role = String(payload.role || "");
      if (!["ADMIN", "MANAGER", "STAFF"].includes(role)) {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    } catch {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/login"],
};
