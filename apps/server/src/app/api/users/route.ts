import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateUserSchema, DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db/client";
import { users, familyMembers } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const allUsers = await db.select().from(users);
  const allMembers = await db.select().from(familyMembers);

  const result = allUsers.map(({ passwordHash: _passwordHash, googleRefreshToken: _googleRefreshToken, sessionVersion: _sessionVersion, ...user }) => ({
    ...user,
    familyMember: allMembers.find((m) => m.userId === user.id) ?? null,
  }));

  return ok(result);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = CreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const existingUsername = await db.query.users.findFirst({
    where: eq(users.username, parsed.data.username),
  });
  if (existingUsername) {
    return err(ErrorCodes.CONFLICT, "That username is already taken", 409);
  }

  if (parsed.data.familyMemberId) {
    const member = await db.query.familyMembers.findFirst({
      where: eq(familyMembers.id, parsed.data.familyMemberId),
    });
    if (!member) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);
    if (member.userId) {
      return err(ErrorCodes.CONFLICT, "That family member already has a login", 409);
    }
  }

  const userId = randomUUID();
  const passwordHash = await hashPassword(parsed.data.password);

  await db.insert(users).values({
    id: userId,
    name: parsed.data.name,
    username: parsed.data.username,
    passwordHash,
    role: parsed.data.role,
    email: parsed.data.email ?? null,
  });

  if (parsed.data.familyMemberId) {
    await db
      .update(familyMembers)
      .set({ userId })
      .where(eq(familyMembers.id, parsed.data.familyMemberId));
  } else {
    await db.insert(familyMembers).values({ id: randomUUID(), name: parsed.data.name, isKid: parsed.data.role === "child" ? 1 : 0, avatarColor: DEFAULT_MEMBER_COLOR, userId });
  }

  const created = await db.query.users.findFirst({ where: eq(users.id, userId) });
  const { passwordHash: _passwordHash, googleRefreshToken: _googleRefreshToken, sessionVersion: _sessionVersion, ...safeUser } = created!;

  return ok(safeUser, 201);
}
