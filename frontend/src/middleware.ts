import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "aranya-organics-dev-jwt-secret-change-in-production"
);

async function resolveRole(req: NextRequest, token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return String(payload.role || "");
  } catch {
    // Fallback to backend verification in case frontend/backend JWT_SECRET differs
    try {
      const meRes = await fetch(new URL("/api/auth/me", req.url), {
        headers: { cookie: req.headers.get("cookie") || "" },
        signal: AbortSignal.timeout(4000),
      });
      if (!meRes.ok) return null;
      const json = (await meRes.json()) as {
        user?: { role?: string } | null;
        data?: { user?: { role?: string } | null };
      };
      const user = json?.data?.user ?? json?.user ?? null;
      return user?.role ? String(user.role) : null;
    } catch {
      return null;
    }
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host = req.headers.get("host") || "";
  const isLocalStorefront =
    host.startsWith("localhost:3000") || host.startsWith("127.0.0.1:3000");
  const isAdminAllowed = !isLocalStorefront || req.headers.get("x-admin-gateway") === "4000";

  // In local dev, block Admin UI and Admin APIs on port 3000 (use port 4000)
  if (
    (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) &&
    !isAdminAllowed
  ) {
    return new NextResponse("Not Found — Admin is only accessible on port 4000", {
      status: 404,
    });
  }

  // If already signed in, never show /login — redirect to /admin or /account
  // (unless reauth=1 is set because the session cookie failed backend verification)
  if (pathname === "/login") {
    const isReauth = req.nextUrl.searchParams.get("reauth") === "1";
    const token = req.cookies.get("aranya_session")?.value;
    if (token && !isReauth) {
      const role = await resolveRole(req, token);
      if (role) {
        const nextParam = req.nextUrl.searchParams.get("next");
        if (nextParam && nextParam.startsWith("/")) {
          if (!nextParam.startsWith("/admin") || isAdminAllowed) {
            return NextResponse.redirect(new URL(nextParam, req.url));
          }
        }
        if (isAdminAllowed && ["ADMIN", "MANAGER", "STAFF"].includes(role)) {
          return NextResponse.redirect(new URL("/admin", req.url));
        }
        return NextResponse.redirect(new URL("/account", req.url));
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

    const role = await resolveRole(req, token);
    if (!role || !["ADMIN", "MANAGER", "STAFF"].includes(role)) {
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
