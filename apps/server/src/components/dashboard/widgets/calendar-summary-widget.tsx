"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UnifiedCalendarItem } from "@home-cms/shared";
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
export function CalendarSummaryWidget({ items, today }: { items: UnifiedCalendarItem[]; today: string }) {
  const todayItems = items.filter((item) => item.date === today);
  const upcoming = items.filter((item) => item.date !== today).slice(0, 4);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">Today &amp; upcoming</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        <div>
          <p className="mb-1 text-xs text-muted-foreground">Today</p>
          {todayItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing on the calendar today</p>
          ) : (
            <ul className="space-y-1">
              {todayItems.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="flex items-center gap-2 text-sm">
                  <span className="text-xs text-muted-foreground">{KIND_LABEL[item.kind]}</span>
                  <span className="truncate">{item.title}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {upcoming.length > 0 && (
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Upcoming</p>
            <ul className="space-y-1">
              {upcoming.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="flex items-center gap-2 text-sm">
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatShortDate(item.date)}</span>
                  <span className="truncate">{item.title}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <WidgetLink href="/calendar">
          Open calendar
        </WidgetLink>
      </CardContent>
    </Card>
  );
}
