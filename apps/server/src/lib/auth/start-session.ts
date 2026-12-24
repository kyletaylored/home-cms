import { cookies, headers } from "next/headers";
import { cookieOptions } from "@/lib/auth/cookie-secure";
import {
  signAccessToken,
  generateRefreshToken,
  storeRefreshToken,
  accessTokenExpiry,
  refreshTokenExpiry,
  durationToSeconds,
} from "@/lib/auth/jwt";

/** Signs a user in on this browser. Server actions only: it sets cookies, and the caller has checked who they are. */
export async function startSession(userId: string, rememberMe: boolean): Promise<void> {
  const accessToken = await signAccessToken(userId);
  const refreshToken = generateRefreshToken();
  const refreshDuration = refreshTokenExpiry(rememberMe);
  await storeRefreshToken(refreshToken, userId, refreshDuration);

  const cookieStore = await cookies();
  const source = { headers: await headers() };
  cookieStore.set("accessToken", accessToken, cookieOptions(durationToSeconds(accessTokenExpiry()), source));
  cookieStore.set("refreshToken", refreshToken, cookieOptions(durationToSeconds(refreshDuration), source));
}
