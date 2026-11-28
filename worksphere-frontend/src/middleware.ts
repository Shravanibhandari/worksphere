import { NextResponse, type NextRequest } from "next/server";
import { canAccess, homePathFor } from "@/lib/roles";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Runs on the server BEFORE a page is rendered. Pages are protected here, not in the browser.
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    // Already signed in? Skip the login page.
    return session
      ? NextResponse.redirect(new URL(homePathFor(session.role), request.url))
      : NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (!canAccess(session.role, pathname)) {
    return NextResponse.redirect(new URL("/forbidden", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/admin/:path*", "/owner/:path*", "/manager/:path*", "/member/:path*"],
};
