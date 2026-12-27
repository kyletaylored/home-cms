import { eq, and, inArray } from "drizzle-orm";
import type { ChoreRotationMode } from "@home-cms/shared";
import { householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions, type Chore } from "@/lib/db/schema";
import { isDueToday } from "@/lib/chores/isDueToday";
import { resolveCurrentTurnMemberId, sortAssignmentsByTurnOrder } from "@/lib/chores/rotation";

export interface ChoreBoardItem {
  chore: Chore;
  assignmentId: string | null;
  memberId: string | null; // null = open "Anyone" pool
  recurrence: string;
  due: boolean;
  done: boolean;
  completionId: string | null;
  completedByMemberId: string | null;
  rotationMode: ChoreRotationMode;
  currentTurnMemberId: string | null;
  rotationMembers: string[];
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

  const todayIso = await householdToday();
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
    const choreAssignmentRows = sortAssignmentsByTurnOrder(
      assignments.filter((a) => a.choreId === chore.id),
    );
    const rotationMode = (chore.rotationMode ?? "none") as ChoreRotationMode;
    const isRotating = rotationMode !== "none" && choreAssignmentRows.length >= 2;
    const currentTurnMemberId = isRotating
      ? resolveCurrentTurnMemberId(chore, choreAssignmentRows, todayIso)
      : null;
    const rotationMembers = isRotating ? choreAssignmentRows.map((a) => a.memberId) : [];

    const targets = isRotating
      ? (() => {
          const activeTurnAssignment =
            choreAssignmentRows.find((a) => a.memberId === currentTurnMemberId) ??
            choreAssignmentRows[0]!;
          return [{ assignment: activeTurnAssignment, memberId: activeTurnAssignment.memberId as string | null }];
        })()
      : choreAssignmentRows.length
        ? choreAssignmentRows.map((a) => ({ assignment: a, memberId: a.memberId as string | null }))
        : [{ assignment: null, memberId: null }]; // unassigned = open "Anyone" pool

    return targets.map(({ assignment, memberId }) => {
      const due = assignment ? isDueToday(assignment, todayIso) : true;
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
        rotationMode,
        currentTurnMemberId,
        rotationMembers,
      };
    });
  });
}
