import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { ResetPasswordRequestSchema } from "@home-cms/shared";
import { consumePasswordResetToken } from "@/lib/auth/password-reset";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db/client";
import { familyMembers, users, refreshTokens } from "@/lib/db/schema";
import { revokeConnectionsOfMember } from "@/lib/mcp/connections";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = ResetPasswordRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const user = await consumePasswordResetToken(parsed.data.token);
  if (!user) {
    return err(ErrorCodes.UNAUTHORIZED, "This reset link is invalid or has expired", 401);
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));

  // Force re-login everywhere — a password reset should invalidate every
  // existing session, not just prevent the old password from working.
  await db.delete(refreshTokens).where(eq(refreshTokens.userId, user.id));
  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, user.id),
    columns: { id: true },
  });
  if (member) revokeConnectionsOfMember(member.id);

  return ok({});
}
