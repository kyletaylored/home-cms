import { db } from "@/lib/db/client";

export interface SynthesizedNotification {
  id: string;
  memberId: string;
  type: string;
  title: string;
  body: string | null;
  linkHref: string | null;
  sourceType: string;
  sourceId: string;
  readAt: null;
  createdAt: string;
}

// "Task due" has no cron/scheduled-job infra to hook into (none exists in
// this codebase yet) — rather than add one, this computes ephemeral,
// never-persisted notification rows on every bell-dropdown fetch by
// comparing tasks.dueAt against now. A meal-reminder synthesizer would
// follow the same shape (compare against GCAL_MEAL_TIME) but is deferred —
// flagged here, not silently dropped, since it's real scope this pass
// doesn't cover.
export async function synthesizeDueSoonNotifications(memberId: string): Promise<SynthesizedNotification[]> {
  const now = new Date();
  const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  const dueTasks = await db.query.tasks.findMany({
    where: (t, { eq, and, isNull, lte }) => and(eq(t.assignedMemberId, memberId), isNull(t.completedAt), lte(t.dueAt, soon)),
  });

  return dueTasks
    .filter((task): task is typeof task & { dueAt: string } => task.dueAt !== null)
    .map((task) => ({
      id: `task-due:${task.id}`,
      memberId,
      type: "task_due",
      title: `"${task.title}" is due soon`,
      body: null,
      linkHref: "/calendar",
      sourceType: "task",
      sourceId: task.id,
      readAt: null,
      createdAt: task.dueAt,
    }));
}
