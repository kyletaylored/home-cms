import { randomUUID } from "node:crypto";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { CreateChoreCompletionSchema } from "@home-cms/shared";
import { invalidError, notFoundError } from "@/lib/api/errors";
import { hasRole } from "@/lib/auth/rbac";
import { resolveReward } from "@/lib/chores/resolveReward";
import { householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions, familyMembers, users } from "@/lib/db/schema";
import { emitNotification } from "@/lib/notifications/emit";

/**
 * Records that a member did a chore, with the reward it earns them, and tells the parents. `oncePerDay` refuses a second
 * completion on the same day, by the same member or by anyone, for callers that may repeat themselves.
 */
export async function completeChore(
  choreId: string,
  input: unknown,
  { oncePerDay }: { oncePerDay?: "member" | "anyone" } = {},
) {
  const chore = await db.query.chores.findFirst({ where: eq(chores.id, choreId) });
  if (!chore) throw notFoundError("Chore not found");
  if (!chore.active) throw invalidError("This chore is archived");

  const parsed = CreateChoreCompletionSchema.safeParse(input);
  if (!parsed.success || !parsed.data.memberId.trim()) {
    throw invalidError("Invalid completion request");
  }

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, parsed.data.memberId),
  });
  if (!member) throw notFoundError("Family member not found");

  const { rewardType, rewardAmount } = resolveReward(chore, member);

  const completion = {
    id: randomUUID(),
    choreId,
    completedByMemberId: member.id,
    completedOn: parsed.data.completedOn ?? (await householdToday()),
    rewardType,
    rewardAmount,
  };
  await db.transaction((tx) => {
    if (oncePerDay) {
      const done = tx
        .select({ id: choreCompletions.id })
        .from(choreCompletions)
        .where(
          and(
            eq(choreCompletions.choreId, choreId),
            oncePerDay === "member" ? eq(choreCompletions.completedByMemberId, member.id) : undefined,
            eq(choreCompletions.completedOn, completion.completedOn),
          ),
        )
        .get();
      if (done) throw invalidError("This chore is already done");
    }
    tx.insert(choreCompletions).values(completion).run();

    if (chore.rotationMode === "per_completion") {
      const activeAssignments = tx
        .select({ id: choreAssignments.id })
        .from(choreAssignments)
        .where(and(eq(choreAssignments.choreId, choreId), eq(choreAssignments.active, 1)))
        .all();
      if (activeAssignments.length >= 2) {
        tx.update(chores)
          .set({ rotationIndex: sql`${chores.rotationIndex} + 1` })
          .where(eq(chores.id, choreId))
          .run();
      }
    }
  });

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

  return completion;
}
