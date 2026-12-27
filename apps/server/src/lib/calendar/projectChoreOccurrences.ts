import { eq, and, gte, lte, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions, type Chore } from "@/lib/db/schema";
import { isDueToday } from "@/lib/chores/isDueToday";
import { householdToday } from "@/lib/date-household";
import { eachDate } from "./dateRange";
import { toIsoUtc } from "./wallTime";

export interface ChoreOccurrence {
  chore: Chore;
  assignmentId: string | null;
  memberId: string | null; // null = open "Anyone" pool
  date: string;
  done: boolean;
}

// Real per-date recurrence projection for chores across [start, end].
// Distinct from getChoreBoard(), which is intentionally today-scoped for
// the Chores page — this generalizes isDueToday() (already
// date-parameterized) across an arbitrary range instead of just "today",
// so the calendar's chore lane shows a chore on every date it's actually
// due rather than only on whatever day happens to be "today" right now.
export async function projectChoreOccurrences(start: string, end: string): Promise<ChoreOccurrence[]> {
  const allChores = await db.select().from(chores).where(eq(chores.active, 1));
  const choreIds = allChores.map((c) => c.id);
  if (!choreIds.length) return [];

  const assignments = await db
    .select()
    .from(choreAssignments)
    .where(and(eq(choreAssignments.active, 1), inArray(choreAssignments.choreId, choreIds)));

  const completions = await db
    .select()
    .from(choreCompletions)
    .where(
      and(
        inArray(choreCompletions.choreId, choreIds),
        gte(choreCompletions.completedOn, start),
        lte(choreCompletions.completedOn, end),
      ),
    );

  // created_at is SQLite's datetime('now'): UTC, without a "Z".
  const createdOn = new Map<string, string>();
  for (const { id, recurrence, createdAt } of assignments) {
    if (recurrence !== "once" || !createdAt) continue;
    createdOn.set(id, await householdToday(new Date(toIsoUtc(createdAt))));
  }

  const dates = eachDate(start, end);
  const occurrences: ChoreOccurrence[] = [];

  for (const chore of allChores) {
    const choreAssignmentRows = assignments.filter((a) => a.choreId === chore.id);
    // Zero assignment rows means the chore is open to anyone — same "Anyone"
    // pool convention getChoreBoard uses.
    const targets = choreAssignmentRows.length
      ? choreAssignmentRows.map((a) => ({ assignment: a, memberId: a.memberId as string | null }))
      : [{ assignment: null, memberId: null }];

    for (const { assignment, memberId } of targets) {
      for (const date of dates) {
        const due = assignment
          ? assignment.recurrence === "once"
            ? (createdOn.get(assignment.id) ?? date) === date // 'once' only ever occurs on its creation date
            : isDueToday(assignment, date)
          : true; // unassigned "Anyone" chores are due every day
        if (!due) continue;

        const done = memberId
          ? completions.some(
              (c) => c.choreId === chore.id && c.completedOn === date && c.completedByMemberId === memberId,
            )
          : completions.some((c) => c.choreId === chore.id && c.completedOn === date);

        occurrences.push({ chore, assignmentId: assignment?.id ?? null, memberId, date, done });
      }
    }
  }

  return occurrences;
}
