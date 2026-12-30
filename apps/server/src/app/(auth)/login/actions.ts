"use server";

import { findUserByLoginIdentifier } from "@/lib/auth/user-lookup";
import { verifyPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/start-session";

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

  // Fails when the password was changed while we were checking the old one.
  if (!(await startSession(user, rememberMe))) return { error: "Wrong username or password" };

  return { success: true };
}
