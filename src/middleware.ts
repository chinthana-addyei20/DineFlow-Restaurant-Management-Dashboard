import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

/**
 * Runs before a page is shown.
 *  - /dashboard/*      -> needs a valid login cookie, otherwise redirect to /login
 *  - /signup           -> if already logged in, go to the dashboard
 *  - /login            -> always allowed (the Home button opens it without logging the user out)
 * (The API routes also check the cookie themselves, so they are protected too.)
 */
export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/dashboard") && !session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + search);
    const response = NextResponse.redirect(loginUrl);
    if (token) response.cookies.delete(SESSION_COOKIE); // remove an invalid/expired cookie
    return response;
  }

  if (pathname === "/signup" && session) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/signup"],
};