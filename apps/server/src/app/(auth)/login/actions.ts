"use server";

import { cookies, headers } from "next/headers";
import { cookieOptions } from "@/lib/auth/cookie-secure";
import { findUserByLoginIdentifier } from "@/lib/auth/user-lookup";
import { verifyPassword } from "@/lib/auth/password";
import {
  signAccessToken,
  generateRefreshToken,
  storeRefreshToken,
  accessTokenExpiry,
  refreshTokenExpiry,
  durationToSeconds,
} from "@/lib/auth/jwt";

export async function loginAction(
  formData: FormData,
): Promise<{ error: string } | { success: true }> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const rememberMe = formData.get("rememberMe") === "1";

  const user = await findUserByLoginIdentifier(username);
  if (!user) return { error: "Wrong username or password" };

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return { error: "Wrong username or password" };

  const accessToken = await signAccessToken(user.id);
  const refreshToken = generateRefreshToken();
  const refreshDuration = refreshTokenExpiry(rememberMe);
  await storeRefreshToken(refreshToken, user.id, refreshDuration);

  const cookieStore = await cookies();
  const source = { headers: await headers() };
  cookieStore.set("accessToken", accessToken, cookieOptions(durationToSeconds(accessTokenExpiry()), source));
  cookieStore.set("refreshToken", refreshToken, cookieOptions(durationToSeconds(refreshDuration), source));

  return { success: true };
}
