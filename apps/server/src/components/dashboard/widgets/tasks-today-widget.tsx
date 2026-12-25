"use client";

import { useId, useState } from "react";
import { Clock, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/use-toast";
import { EmptyState } from "@/components/empty-state";
import { MemberDot } from "@/components/member-dot";
import { DEFAULT_MEMBER_COLOR, type UnifiedCalendarItem } from "@home-cms/shared";
import { WidgetLink } from "../widget-link";

type TaskItem = Extract<UnifiedCalendarItem, { kind: "task" }>;

// Distinct from upcoming_chores (gamified, points-based) and meal_preview —
// tasks are the plain to-do concept (lib/db/schema.ts's `tasks` table).
// Today's tasks come from getUnifiedRange and incomplete overdue tasks come
// from getDashboardData. Toggling completion calls PATCH /api/tasks/[id]
// with completedAt, matching the rest of the app.
export function TasksTodayWidget({
  items,
  today,
  members,
}: {
  items: UnifiedCalendarItem[];
  today: string;
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
}) {
  const checkboxPrefix = useId();
  const { toast } = useToast();
  const [completedOverrides, setCompletedOverrides] = useState<Record<string, boolean>>({});
  // Reset optimistic state when fresh server data arrives (KeepFresh).
  const [seenItems, setSeenItems] = useState(items);
  if (items !== seenItems) {
    setSeenItems(items);
    setCompletedOverrides({});
  }

  function revertOverride(taskId: string) {
    setCompletedOverrides((prev) => {
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
  }

  async function toggleTask(taskId: string, currentlyCompleted: boolean) {
    const nextCompleted = !currentlyCompleted;
    setCompletedOverrides((prev) => ({ ...prev, [taskId]: nextCompleted }));
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completedAt: nextCompleted ? new Date().toISOString() : null }),
      });
      if (!res.ok) {
        revertOverride(taskId);
        toast({ title: "Couldn't update task", variant: "destructive" });
      }
    } catch {
      revertOverride(taskId);
      toast({ title: "Couldn't update task", variant: "destructive" });
    }
  }

  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));
  const tasks = items
    .filter(
      (item): item is TaskItem =>
        item.kind === "task" && (item.date === today || (item.date < today && !item.completed)),
    )
    .map((task) => ({
      ...task,
      isCompleted: completedOverrides[task.id] ?? task.completed,
    }))
    .sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted) || a.date.localeCompare(b.date));

  const completedCount = tasks.filter((t) => t.isCompleted).length;

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="flex shrink-0 flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">Tasks</CardTitle>
        {tasks.length > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground">
            {completedCount}/{tasks.length}
          </span>
        )}
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {tasks.length === 0 ? (
          <EmptyState variant="all-done" title="No tasks due today" className="py-6" />
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {tasks.map((task) => {
              const member = task.memberId ? membersById[task.memberId] : undefined;
              const isOverdue = !task.isCompleted && task.date < today;
              const isDueToday = !task.isCompleted && task.date === today;
              const checkboxId = `${checkboxPrefix}-${task.id}`;
              return (
                <li
                  key={task.id}
                  className={
                    task.isCompleted
                      ? "flex min-h-(--touch-target) items-center gap-3 bg-secondary/40 px-3 py-2 transition-colors"
                      : "flex min-h-(--touch-target) items-center gap-3 px-3 py-2 transition-colors hover:bg-secondary/50"
                  }
                >
                  <Checkbox
                    id={checkboxId}
                    checked={task.isCompleted}
                    onCheckedChange={() => toggleTask(task.id, task.isCompleted)}
                    aria-label={`Mark ${task.title} as ${task.isCompleted ? "not done" : "done"}`}
                  />
                  <label htmlFor={checkboxId} className="min-w-0 flex-1 cursor-pointer">
                    <p
                      className={
                        task.isCompleted
                          ? "truncate text-sm text-muted-foreground line-through"
                          : "truncate text-sm text-foreground"
                      }
                    >
                      {task.title}
                    </p>
                    {(isOverdue || isDueToday || member) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                        {isOverdue && (
                          <span className="inline-flex items-center gap-1 text-foreground">
                            <TriangleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
                            <span>Overdue</span>
                          </span>
                        )}
                        {!isOverdue && isDueToday && (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
                            <span>Due today</span>
                          </span>
                        )}
                        {member && (
                          <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
                            <MemberDot color={member.avatarColor ?? DEFAULT_MEMBER_COLOR} />
                            <span className="truncate">{member.name}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <WidgetLink href="/calendar">Open calendar</WidgetLink>
      </CardContent>
    </Card>
  );
}
