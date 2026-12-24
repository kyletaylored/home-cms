import { eq, and, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions, type Chore } from "@/lib/db/schema";
import { isDueToday } from "@/lib/chores/isDueToday";

export interface ChoreBoardItem {
  chore: Chore;
  assignmentId: string | null;
  memberId: string | null; // null = open "Anyone" pool
  recurrence: string;
  due: boolean;
  done: boolean;
  completionId: string | null;
  completedByMemberId: string | null;
}

// Computes "what's on the chore board today" — due-today resolution plus
// completion status — shared by the web Server Component page and the
// mobile-facing /api/chores/board endpoint, so the two clients can never
// silently drift on what "due today" or "done" means.
export async function getChoreBoard(): Promise<ChoreBoardItem[]> {
  const allChores = await db.select().from(chores).where(eq(chores.active, 1));
  const choreIds = allChores.map((c) => c.id);

  const assignments = choreIds.length
    ? await db
        .select()
        .from(choreAssignments)
        .where(and(eq(choreAssignments.active, 1), inArray(choreAssignments.choreId, choreIds)))
    : [];

  const todayIso = new Date().toISOString().slice(0, 10);
  const todaysCompletions = choreIds.length
    ? await db
        .select()
        .from(choreCompletions)
        .where(
          and(eq(choreCompletions.completedOn, todayIso), inArray(choreCompletions.choreId, choreIds)),
        )
    : [];

  // "once" assignments need their all-time completion history (not just
  // today's) to know whether they've ever been done at all.
  const onceAssignments = assignments.filter((a) => a.recurrence === "once");
  const onceCompletions = onceAssignments.length
    ? await db
        .select()
        .from(choreCompletions)
        .where(inArray(choreCompletions.choreId, onceAssignments.map((a) => a.choreId)))
    : [];

  return allChores.flatMap((chore) => {
    const choreAssignmentRows = assignments.filter((a) => a.choreId === chore.id);
    const targets = choreAssignmentRows.length
      ? choreAssignmentRows.map((a) => ({ assignment: a, memberId: a.memberId as string | null }))
      : [{ assignment: null, memberId: null }]; // unassigned = open "Anyone" pool

    return targets.map(({ assignment, memberId }) => {
      const due = assignment ? isDueToday(assignment) : true;
      const isOnce = assignment?.recurrence === "once";
      const matching = isOnce
        ? memberId
          ? onceCompletions.filter((c) => c.choreId === chore.id && c.completedByMemberId === memberId)
          : []
        : memberId
          ? todaysCompletions.filter((c) => c.choreId === chore.id && c.completedByMemberId === memberId)
          : todaysCompletions.filter((c) => c.choreId === chore.id);

      const latest = matching
        .slice()
        .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""))
        .at(-1);

      return {
        chore,
        assignmentId: assignment?.id ?? null,
        memberId,
        recurrence: assignment?.recurrence ?? "once",
        due,
        done: Boolean(latest),
        completionId: latest?.id ?? null,
        completedByMemberId: latest?.completedByMemberId ?? null,
      };
    });
  });
}
