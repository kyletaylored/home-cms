import { type NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { chores, choreAssignments } from "@/lib/db/schema";
import { resolveCurrentTurnMemberId } from "@/lib/chores/rotation";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const chore = await db.query.chores.findFirst({ where: eq(chores.id, params.id) });
  if (!chore) return err(ErrorCodes.NOT_FOUND, "Chore not found", 404);
  if (!chore.active) return err(ErrorCodes.VALIDATION_ERROR, "This chore is archived", 400);

  const todayIso = await householdToday();
  const result = await db.transaction((tx) => {
    const [updated] = tx
      .update(chores)
      .set({ rotationIndex: sql`${chores.rotationIndex} + 1` })
      .where(eq(chores.id, params.id))
      .returning()
      .all();

    const activeAssignments = tx
      .select()
      .from(choreAssignments)
      .where(and(eq(choreAssignments.choreId, params.id), eq(choreAssignments.active, 1)))
      .all();

    const currentTurnMemberId = updated
      ? resolveCurrentTurnMemberId(updated, activeAssignments, todayIso)
      : null;

    return updated
      ? {
          choreId: updated.id,
          rotationIndex: updated.rotationIndex,
          currentTurnMemberId,
        }
      : null;
  });

  if (!result) return err(ErrorCodes.NOT_FOUND, "Chore not found", 404);
  return ok(result);
}
