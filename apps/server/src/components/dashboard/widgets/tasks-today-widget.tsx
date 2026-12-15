"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/avatar-shared";
import { DEFAULT_MEMBER_COLOR, type UnifiedCalendarItem } from "@home-cms/shared";

// Distinct from upcoming_chores (gamified, points-based) and meal_preview —
// tasks are the plain to-do concept (lib/db/schema.ts's `tasks` table),
// already surfaced into getUnifiedRange's output with memberId, so no new
// query is needed here.
export function TasksTodayWidget({
  items,
  today,
  members,
}: {
  items: UnifiedCalendarItem[];
  today: string;
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));
  const tasks = items
    .filter((item): item is Extract<UnifiedCalendarItem, { kind: "task" }> => item.kind === "task" && item.date === today)
    .sort((a, b) => Number(a.completed) - Number(b.completed));

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">Tasks</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tasks due today</p>
        ) : (
          <ul className="space-y-1.5">
            {tasks.map((task) => {
              const member = task.memberId ? membersById[task.memberId] : undefined;
              return (
                <li key={task.id} className="flex items-center gap-2 text-sm">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${task.completed ? "bg-primary" : "border border-muted-foreground"}`}
                  />
                  <span className={`truncate flex-1 ${task.completed ? "text-muted-foreground line-through" : ""}`}>
                    {task.title}
                  </span>
                  {member && (
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
                      style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                    >
                      {initials(member.name)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Link href="/calendar" className="inline-block text-xs font-medium text-primary underline">
          Open calendar
        </Link>
      </CardContent>
    </Card>
  );
}
