import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateChoreSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, familyMembers } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

import { sortAssignmentsByTurnOrder } from "@/lib/chores/rotation";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const allChores = await db.select().from(chores);
  const withAssignments = await Promise.all(
    allChores.map(async (chore) => {
      const assignments = sortAssignmentsByTurnOrder(
        await db.select().from(choreAssignments).where(eq(choreAssignments.choreId, chore.id)),
      );
      return {
        ...chore,
        assignments: assignments.map((a) => ({
          ...a,
          recurrenceDays: a.recurrenceDays ? JSON.parse(a.recurrenceDays) : null,
        })),
      };
    }),
  );

  return ok(withAssignments);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = CreateChoreSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid chore details", 400);
  }

  const creatorMember = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
  });

  const rotationMode = parsed.data.rotationMode ?? "none";
  const rotationAnchorDate =
    parsed.data.rotationAnchorDate !== undefined
      ? parsed.data.rotationAnchorDate
      : rotationMode === "weekly"
        ? await householdToday()
        : null;

  const chore = {
    id: randomUUID(),
    name: parsed.data.name,
    icon: parsed.data.icon ?? null,
    pointsValue: parsed.data.pointsValue ?? null,
    currencyValueCents: parsed.data.currencyValueCents ?? null,
    rotationMode,
    rotationIndex: 0,
    rotationAnchorDate,
    createdByMemberId: creatorMember?.id ?? null,
  };
  await db.insert(chores).values(chore);

  const created = await db.query.chores.findFirst({ where: eq(chores.id, chore.id) });
  return ok({ ...created, assignments: [] }, 201);
}
