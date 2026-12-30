"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { OwnedRow } from "@/components/owned-row";
import { WidgetLink } from "../widget-link";

const KIND_LABEL: Record<UnifiedCalendarItem["kind"], string> = {
  event: "Event",
  meal: "Meal",
  task: "Task",
  chore: "Chore",
};

function formatShortDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// Items are pre-filtered by the caller to "today through the next few
// days" and to non-chore kinds (calendar_summary is meant to be a quick
// glance at events/meals/tasks — chores get their own widget).
export function CalendarSummaryWidget({
  items,
  today,
  members,
}: {
  items: UnifiedCalendarItem[];
  today: string;
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
}) {
  const row = (item: UnifiedCalendarItem, when: string) => {
    const owner = item.kind === "meal" ? undefined : members.find((member) => member.id === item.memberId);
    return (
      <li key={`${item.kind}-${item.id}`}>
        <OwnedRow
          compact
          avatar="end"
          owner={owner}
          leading={<span className="w-20 shrink-0 text-xs tabular-nums">{when}</span>}
          title={item.title}
          meta={owner && <span className="sr-only">{owner.name}</span>}
        />
      </li>
    );
  };
  const todayItems = items.filter((item) => item.date === today);
  const upcoming = items.filter((item) => item.date !== today).slice(0, 3);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle>Today &amp; upcoming</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        <div>
          <p className="mb-1.5 text-sm font-semibold">Today</p>
          {todayItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing on the calendar today</p>
          ) : (
            <ul className="space-y-1.5">{todayItems.map((item) => row(item, KIND_LABEL[item.kind]))}</ul>
          )}
        </div>
        {upcoming.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-semibold">Upcoming</p>
            <ul className="space-y-1.5">{upcoming.map((item) => row(item, formatShortDate(item.date)))}</ul>
          </div>
        )}
        <WidgetLink href="/calendar">
          Open calendar
        </WidgetLink>
      </CardContent>
    </Card>
  );
}
