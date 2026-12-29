import { type NextRequest } from "next/server";
import { eq, ne, and, sql } from "drizzle-orm";
import { AdminUpdateUserSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole, roleCovers } from "@/lib/auth/rbac";
import { hashPassword } from "@/lib/auth/password";
import { revokeConnectionsOfMember } from "@/lib/mcp/connections";
import { endAllSessions } from "@/lib/auth/jwt";
import { db } from "@/lib/db/client";
import { users, familyMembers } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

async function countOtherAdmins(excludingUserId: string): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(and(eq(users.role, "admin"), ne(users.id, excludingUserId)));
  return rows[0]?.count ?? 0;
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "User not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = AdminUpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  if (existing.role === "admin" && parsed.data.role && parsed.data.role !== "admin") {
    const otherAdmins = await countOtherAdmins(params.id);
    if (otherAdmins === 0) {
      return err(ErrorCodes.CONFLICT, "Cannot demote the last remaining admin", 409);
    }
  }

  const { password, ...rest } = parsed.data;
  const updates: Record<string, unknown> = { ...rest };
  if (password) updates.passwordHash = await hashPassword(password);

  await db.update(users).set(updates).where(eq(users.id, params.id));
  // Like a reset by email, a new password signs the person out everywhere. Not the admin doing it to themselves here.
  if (password && params.id !== authResult.user.id) await endAllSessions(params.id);

  const roleLowered = parsed.data.role && !roleCovers({ role: parsed.data.role }, existing.role);
  if (password || roleLowered) {
    // A new password is for a login that may be in the wrong hands, and so may the secrets of their assistants be. With
    // a lower role, only the ones they connected for others: they may no longer have those people's rights.
    const member = await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, params.id) });
    if (member) revokeConnectionsOfMember(member.id, password ? "all" : "made-for-others");
  }

  const updated = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  const { passwordHash: _passwordHash, googleRefreshToken: _googleRefreshToken, sessionVersion: _sessionVersion, ...safeUser } = updated!;
  return ok(safeUser);
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "User not found", 404);

  if (existing.role === "admin") {
    const otherAdmins = await countOtherAdmins(params.id);
    if (otherAdmins === 0) {
      return err(ErrorCodes.CONFLICT, "Cannot delete the last remaining admin", 409);
    }
  }

  // family_members.user_id's FK action wasn't preserved when the column was
  // added via a later ALTER TABLE migration (SQLite limitation) — null it out
  // explicitly rather than relying on an ON DELETE SET NULL that isn't
  // actually in effect at the DB level, or this delete throws a raw FK error.
  db.transaction((tx) => {
    // An assistant has the rights of its member's login, so it goes with the login, and so do the ones this person made
    // for others: they were shown those secrets too.
    const members = tx
      .select({ id: familyMembers.id })
      .from(familyMembers)
      .where(eq(familyMembers.userId, params.id))
      .all();
    for (const member of members) revokeConnectionsOfMember(member.id, "all", tx);
    tx.update(familyMembers).set({ userId: null }).where(eq(familyMembers.userId, params.id)).run();
    tx.delete(users).where(eq(users.id, params.id)).run();
  });
  return ok({});
}
