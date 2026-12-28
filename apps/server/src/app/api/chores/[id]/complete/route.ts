import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { CreateChoreCompletionSchema } from "@home-cms/shared";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { childActsForOther } from "@/lib/auth/child-access";
import { hasRole, isChild } from "@/lib/auth/rbac";
import { householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions, familyMembers, users } from "@/lib/db/schema";
import { resolveReward } from "@/lib/chores/resolveReward";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { withBalanceLock } from "@/lib/chores/balance-lock";
import { emitNotification } from "@/lib/notifications/emit";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Self-service, same tier as meal_ratings/kids_picks — the shared household
// session on the kiosk display is enough, no PIN needed to check off a
// chore. Only spending from the bank (redeem/payout) is PIN-gated.
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const chore = await db.query.chores.findFirst({ where: eq(chores.id, params.id) });
  if (!chore) return err(ErrorCodes.NOT_FOUND, "Chore not found", 404);
  if (!chore.active) return err(ErrorCodes.VALIDATION_ERROR, "This chore is archived", 400);

  const body = await request.json().catch(() => null);
  const parsed = CreateChoreCompletionSchema.safeParse(body);
  if (!parsed.success || !parsed.data.memberId.trim()) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid completion request", 400);
  }

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, parsed.data.memberId),
  });
  if (!member) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  const byChild = authResult.kind === "user" && isChild(authResult.user);
  if (authResult.kind === "user" && (await childActsForOther(authResult.user, member.id))) {
    return err(ErrorCodes.FORBIDDEN, "You can only tick off your own chores", 403);
  }

  const { rewardType, rewardAmount } = resolveReward(chore, member);
  const today = await householdToday();

  const completion = {
    id: randomUUID(),
    choreId: params.id,
    completedByMemberId: member.id,
    completedOn: byChild ? today : (parsed.data.completedOn ?? today),
    rewardType,
    rewardAmount,
  };
  const record = async () => db.transaction((tx) => {
    tx.insert(choreCompletions).values(completion).run();

    if (chore.rotationMode === "per_completion") {
      const activeAssignments = tx
        .select({ id: choreAssignments.id })
        .from(choreAssignments)
        .where(and(eq(choreAssignments.choreId, params.id), eq(choreAssignments.active, 1)))
        .all();
      if (activeAssignments.length >= 2) {
        tx.update(chores)
          .set({ rotationIndex: sql`${chores.rotationIndex} + 1` })
          .where(eq(chores.id, params.id))
          .run();
      }
    }
  });

  if (byChild || authResult.kind === "device") {
    // Chores pay out, so a child or a kitchen screen can only tick one that is the member's (or anyone's), due today and
    // not done yet. The lock keeps two taps, or a tap on a screen that is behind, from counting twice.
    const recorded = await withBalanceLock(params.id, async () => {
      const board = await getChoreBoard();
      const open = board.some(
        (item) =>
          item.chore.id === params.id &&
          item.due &&
          !item.done &&
          (item.memberId === null || item.memberId === member.id),
      );
      if (open) await record();
      return open;
    });
    if (!recorded) return err(ErrorCodes.FORBIDDEN, "This chore is already done, or isn't due for them today", 403);
  } else {
    await record();
  }

  // Notify managers/admins (parents), not the completing member themselves
  // — even if a manager completes their own chore, they don't need a
  // notification about their own action.
  const managerMembers = await db
    .select({ id: familyMembers.id, role: users.role })
    .from(familyMembers)
    .innerJoin(users, eq(familyMembers.userId, users.id))
    .where(isNotNull(familyMembers.userId));
  for (const manager of managerMembers) {
    if (manager.id === member.id) continue;
    if (!hasRole({ role: manager.role }, "family_manager")) continue;
    await emitNotification({
      memberId: manager.id,
      type: "chore_completed",
      title: `${member.name} completed "${chore.name}"`,
      linkHref: "/chores",
      sourceType: "chore_completion",
      sourceId: completion.id,
    });
  }

  return ok(completion, 201);
}
