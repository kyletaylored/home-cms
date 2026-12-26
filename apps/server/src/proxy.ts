import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions } from "@/lib/auth/cookie-secure";
import { verifyAccessToken, rotateRefreshTokenOnce, accessTokenExpiry, durationToSeconds } from "@/lib/auth/jwt";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/devices";

// Proxy (the renamed "middleware" file convention, Next.js 16+) always runs
// on the Node.js runtime now — there's no Edge option anymore, and setting
// a `runtime` key in this config throws. That's exactly what we need,
// since token rotation below hits better-sqlite3, which needs real Node
// APIs; the old middleware.ts had to opt into "nodejs" explicitly because
// Edge was the default back then.
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|login|setup|pair).*)"],
};

const APPROVED_DEVICE_PAGE_PREFIXES = [
  "/dashboard",
  "/recipes",
  "/planner",
  "/shopping",
  "/chores",
  "/calendar",
  "/family",
  "/kiosk",
];

function isApprovedDevicePath(pathname: string): boolean {
  if (pathname === "/") return true;
  return APPROVED_DEVICE_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

// Silently refreshes an expired-or-missing access token from a still-valid
// refresh token, so a page load never bounces to /login just because the
// short-lived access token expired mid-session — the actual fix for
// "logged out too often," rather than just lengthening expiries. Runs
// before every page in the (app)/(setup) route groups; API routes handle
// their own 401s via requireAuth so refresh-on-behalf-of-the-client doesn't
// apply there.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Kiosk mode (see app/kiosk/route.ts) stays fully interactive everywhere
  // except here — /settings and /users are blocked outright, redirecting
  // back to /dashboard, regardless of what the signed-in account's role
  // would otherwise permit. This is the actual enforcement point; the nav
  // simply not showing a Settings icon in kiosk mode is UX, not security.
  if (request.cookies.get("kiosk_mode")?.value === "1") {
    if (pathname === "/settings" || pathname.startsWith("/settings/") || pathname === "/users" || pathname.startsWith("/users/")) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  const accessToken = request.cookies.get("accessToken")?.value;
  if (accessToken && (await verifyAccessToken(accessToken))) {
    return NextResponse.next();
  }

  const refreshToken = request.cookies.get("refreshToken")?.value;
  if (!refreshToken) {
    // Device-only sessions stay strictly within approved screen pages.
    if (request.cookies.get(DEVICE_COOKIE_NAME)?.value && !isApprovedDevicePath(pathname)) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  const rotated = await rotateRefreshTokenOnce(refreshToken);
  if (!rotated) {
    if (request.cookies.get(DEVICE_COOKIE_NAME)?.value && !isApprovedDevicePath(pathname)) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  // Update the incoming request's own cookies too, so Server Components
  // rendering this same request see the refreshed session immediately
  // instead of redirecting to /login and needing a second round trip.
  request.cookies.set("accessToken", rotated.accessToken);
  request.cookies.set("refreshToken", rotated.refreshToken);

  const response = NextResponse.next({ request });
  const refreshMaxAge = Math.max(
    Math.round((new Date(rotated.refreshExpiresAt).getTime() - Date.now()) / 1000),
    0,
  );
  response.cookies.set("accessToken", rotated.accessToken, cookieOptions(durationToSeconds(accessTokenExpiry()), request));
  response.cookies.set("refreshToken", rotated.refreshToken, cookieOptions(refreshMaxAge, request));
  return response;
}
