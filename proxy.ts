import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { safeCallbackUrl } from "@/lib/redirect";

// Pages for visitors who are not logged in. A logged-in user is sent on to the
// app: "/" is the public landing page.
const AUTH_PAGES = ["/", "/login", "/sign-up"];

// Optimistic checks, run before a route renders:
// - logged-out visitors to protected routes go to the login page
// - logged-in users who open the login or sign-up page are sent on to the app
// Every protected page also checks the session itself, because proxy alone is
// not a complete authorization check.
export default auth((request) => {
  const { pathname, origin, searchParams } = request.nextUrl;

  // Server actions are let through: they check the session themselves, and a
  // redirect from here reaches the page as an error screen instead of the login
  // form, which is what someone signed out on another device would see.
  if (request.method === "POST" && request.headers.has("next-action")) {
    return NextResponse.next();
  }

  if (AUTH_PAGES.includes(pathname)) {
    if (!request.auth) return NextResponse.next();
    const target = safeCallbackUrl(searchParams.get("callbackUrl"));
    return NextResponse.redirect(
      new URL(target === "/" ? "/dashboard" : target, origin),
    );
  }

  if (request.auth) return NextResponse.next();

  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set(
    "callbackUrl",
    request.nextUrl.pathname + request.nextUrl.search,
  );
  return NextResponse.redirect(loginUrl);
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/expenses/:path*",
    "/budgets/:path*",
    "/recurring/:path*",
    "/settings/:path*",
    "/",
    "/login",
    "/sign-up",
  ],
};
