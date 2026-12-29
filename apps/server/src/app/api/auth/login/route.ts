import { type NextRequest } from "next/server";
import { LoginRequestSchema } from "@home-cms/shared";
import { findUserByLoginIdentifier } from "@/lib/auth/user-lookup";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, refreshTokenExpiry } from "@/lib/auth/jwt";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = LoginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const { username, password } = parsed.data;
  const user = await findUserByLoginIdentifier(username);
  if (!user) {
    return err(ErrorCodes.UNAUTHORIZED, "Invalid username or password", 401);
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return err(ErrorCodes.UNAUTHORIZED, "Invalid username or password", 401);
  }

  // The mobile app has no "session" concept of its own — always store the
  // long-lived duration, same as a web "Remember me" login.
  const session = await createSession(user, refreshTokenExpiry(true));
  // The password was changed while we were checking the old one.
  if (!session) return err(ErrorCodes.UNAUTHORIZED, "Invalid username or password", 401);

  return ok(session);
}
