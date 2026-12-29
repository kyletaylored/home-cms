import { cookies, headers } from "next/headers";
import { cookieOptions } from "@/lib/auth/cookie-secure";
import { createSession, accessTokenExpiry, refreshTokenExpiry, durationToSeconds, type SignedInUser } from "@/lib/auth/jwt";

/**
 * Signs a user in on this browser. Server actions only: it sets cookies, and the caller has checked who they are.
 * False if their password changed or their sessions were ended since `user` was read; see `createSession`.
 */
export async function startSession(user: SignedInUser, rememberMe: boolean): Promise<boolean> {
  const refreshDuration = refreshTokenExpiry(rememberMe);
  const session = await createSession(user, refreshDuration);
  if (!session) return false;

  const cookieStore = await cookies();
  const source = { headers: await headers() };
  cookieStore.set("accessToken", session.accessToken, cookieOptions(durationToSeconds(accessTokenExpiry()), source));
  cookieStore.set("refreshToken", session.refreshToken, cookieOptions(durationToSeconds(refreshDuration), source));
  return true;
}
