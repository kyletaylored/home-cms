import { type NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, type Device, type User } from "@/lib/db/schema";
import { userIdForRefreshToken, verifyAccessToken } from "./jwt";
import { authenticateDeviceToken, DEVICE_COOKIE_NAME } from "./devices";
import { childMayCall } from "./child-calls";
import { isChild } from "./rbac";

export async function requireAuth(
  request: NextRequest,
): Promise<{ user: User } | NextResponse> {
  const authHeader = request.headers.get("authorization");
  // The web app stores tokens in httpOnly cookies (inaccessible to client JS),
  // so same-origin browser fetches rely on the cookie instead of the header.
  // The mobile app always sends an explicit Authorization: Bearer header.
  // A paired kitchen screen's cookie is refused here. Routes that accept one use requireAuthOrDevice.
  const token = authHeader?.replace("Bearer ", "") || request.cookies.get("accessToken")?.value;
  // proxy.ts renews an expired access token on page loads, but not on API calls, so a page left open past the token's
  // hour (a kitchen screen) would have every save refused. For a browser session, a refresh token that is still
  // valid counts too. It is only looked up, not rotated: parallel API calls would each try to use it up.
  const refreshToken = authHeader ? undefined : request.cookies.get("refreshToken")?.value;
  if (!token && !refreshToken) {
    return NextResponse.json(
      { data: null, error: { code: "UNAUTHORIZED", message: "No token" } },
      { status: 401 },
    );
  }

  const userId =
    (token ? (await verifyAccessToken(token))?.userId : undefined) ??
    (refreshToken ? await userIdForRefreshToken(refreshToken) : null);
  if (!userId) {
    return NextResponse.json(
      { data: null, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
      { status: 401 },
    );
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  if (!user) {
    return NextResponse.json(
      { data: null, error: { code: "UNAUTHORIZED", message: "User not found" } },
      { status: 401 },
    );
  }

  if (isChild(user) && !childMayCall(request.method, request.nextUrl.pathname)) {
    return NextResponse.json(
      { data: null, error: { code: "FORBIDDEN", message: "A child's login can't do this" } },
      { status: 403 },
    );
  }

  return { user };
}

export type AuthOrDeviceResult =
  | { kind: "user"; user: User }
  | { kind: "device"; device: Device };

/**
 * For the few routes a paired kitchen screen may call: a signed-in user, or a screen's own cookie. Everything else uses
 * requireAuth, which refuses screens. A request with an Authorization header is never treated as a screen.
 */
export async function requireAuthOrDevice(
  request: NextRequest,
): Promise<AuthOrDeviceResult | NextResponse> {
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;
    return { kind: "user", user: authResult.user };
  }

  const hasUserCookie =
    Boolean(request.cookies.get("accessToken")?.value) ||
    Boolean(request.cookies.get("refreshToken")?.value);
  if (hasUserCookie) {
    const authResult = await requireAuth(request);
    if (!(authResult instanceof NextResponse)) {
      return { kind: "user", user: authResult.user };
    }
  }

  const deviceCookie = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
  if (deviceCookie) {
    const device = await authenticateDeviceToken(deviceCookie);
    if (device) {
      return { kind: "device", device };
    }
  }

  return NextResponse.json(
    { data: null, error: { code: "UNAUTHORIZED", message: "No valid session" } },
    { status: 401 },
  );
}
