import { type NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, type User } from "@/lib/db/schema";
import { userIdForRefreshToken, verifyAccessToken } from "./jwt";

export async function requireAuth(
  request: NextRequest,
): Promise<{ user: User } | NextResponse> {
  const authHeader = request.headers.get("authorization");
  // The web app stores tokens in httpOnly cookies (inaccessible to client JS),
  // so same-origin browser fetches rely on the cookie instead of the header.
  // The mobile app always sends an explicit Authorization: Bearer header.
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

  return { user };
}
