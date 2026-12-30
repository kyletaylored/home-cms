"use client";

import { useId, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/use-toast";
import { EmptyState } from "@/components/empty-state";
import { OverdueTag } from "@/components/overdue-tag";
import { OwnedRow } from "@/components/owned-row";
import type { UnifiedCalendarItem } from "@home-cms/shared";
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
        <CardTitle>Tasks</CardTitle>
        {tasks.length > 0 && (
          <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
            {`${completedCount} of ${tasks.length} done`}
          </span>
        )}
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {tasks.length === 0 ? (
          <EmptyState variant="all-done" title="No tasks due today" className="py-6" />
        ) : (
          <ul className="space-y-2">
            {tasks.map((task) => {
              const member = task.memberId ? membersById[task.memberId] : undefined;
              const isOverdue = !task.isCompleted && task.date < today;
              const isDueToday = !task.isCompleted && task.date === today;
              const checkboxId = `${checkboxPrefix}-${task.id}`;
              return (
                <li key={task.id}>
                  <OwnedRow
                    owner={member}
                    title={task.title}
                    done={task.isCompleted}
                    htmlFor={checkboxId}
                    meta={
                      (isOverdue || isDueToday || member) && (
                        <>
                          {isOverdue && <OverdueTag />}
                          {isDueToday && <span>Due today</span>}
                          {member && <span className="truncate">{member.name}</span>}
                        </>
                      )
                    }
                    trailing={
                      <Checkbox
                        id={checkboxId}
                        size="lg"
                        checked={task.isCompleted}
                        onCheckedChange={() => toggleTask(task.id, task.isCompleted)}
                        aria-label={`Mark ${task.title} as ${task.isCompleted ? "not done" : "done"}`}
                      />
                    }
                  />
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
