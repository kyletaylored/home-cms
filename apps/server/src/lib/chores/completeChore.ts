import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { CreateChoreCompletionSchema } from "@home-cms/shared";
import { ErrorCodes, invalidError, notFoundError, ServiceError } from "@/lib/api/errors";
import { withBalanceLock } from "@/lib/chores/balance-lock";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { resolveReward } from "@/lib/chores/resolveReward";
import { householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions, familyMembers } from "@/lib/db/schema";
import { notifyAllowed } from "@/lib/notifications/emit";

interface CompleteChoreOptions {
  /** Only a chore that is the member's (or anyone's), due today and not done yet, because chores pay out. */
  onlyIfOpen?: boolean;
  /** Ignores another date in the input. */
  onlyToday?: boolean;
  mayCompleteFor?: (memberId: string) => Promise<boolean>;
}

/** Records that a member did a chore, with the reward it earns them, and tells the parents. */
export async function completeChore(choreId: string, input: unknown, options: CompleteChoreOptions = {}) {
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
  if (options.mayCompleteFor && !(await options.mayCompleteFor(member.id))) {
    throw new ServiceError(ErrorCodes.FORBIDDEN, "You can only tick off your own chores", 403);
  }

  const { rewardType, rewardAmount } = resolveReward(chore, member);
  const today = await householdToday();

  const values = {
    id: randomUUID(),
    choreId,
    completedByMemberId: member.id,
    completedOn: options.onlyToday ? today : (parsed.data.completedOn ?? today),
    rewardType,
    rewardAmount,
  };
  const record = async () => db.transaction((tx) => {
    const completion = tx.insert(choreCompletions).values(values).returning().get();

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
    return completion;
  });

  let completion;
  if (options.onlyIfOpen) {
    // The lock keeps two taps, or a tap on a screen that is behind, from counting twice.
    completion = await withBalanceLock(choreId, async () => {
      const open = (await getChoreBoard()).some(
        (item) =>
          item.chore.id === choreId &&
          item.due &&
          !item.done &&
          (item.memberId === null || item.memberId === member.id),
      );
      return open ? record() : null;
    });
    if (!completion) {
      throw new ServiceError(ErrorCodes.FORBIDDEN, "This chore is already done, or isn't due for them today", 403);
    }
  } else {
    completion = await record();
  }

  // A parent isn't told about a chore they did themselves.
  await notifyAllowed(
    {
      type: "chore_completed",
      title: `${member.name} completed "${chore.name}"`,
      linkHref: "/chores",
      sourceType: "chore_completion",
      sourceId: completion.id,
    },
    { exceptMemberId: member.id },
  );

  return completion;
}
