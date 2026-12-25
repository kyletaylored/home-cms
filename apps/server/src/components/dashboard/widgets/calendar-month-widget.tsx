"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { monthGridDates } from "@/lib/calendar/dateRange";
import { itemColor } from "@/lib/calendar/item-meta";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { WidgetLink } from "../widget-link";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

// A glance widget, not an interactive calendar — each day just shows a
// density dot per item (colored by whichever member/kind itemColor
// picks) rather than the main calendar's per-item chips, since a mini grid
// cell has no room for titles.
export function CalendarMonthWidget({
  items,
  today,
  members,
}: {
  items: UnifiedCalendarItem[];
  today: string;
  members: Array<{ id: string; avatarColor: string | null }>;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));
  const days = monthGridDates(today);
  const currentMonth = today.slice(0, 7);
  const monthLabel = new Date(`${today}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">{monthLabel}</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-7 gap-1 text-center">
          {DAY_LABELS.map((label, i) => (
            <span key={i} className="text-xs font-semibold text-muted-foreground">
              {label}
            </span>
          ))}
          {days.map((date) => {
            const dayItems = items.filter((item) => item.date === date);
            const isToday = date === today;
            const inMonth = date.slice(0, 7) === currentMonth;
            const dots = dayItems.slice(0, 3);
            return (
              <div
                key={date}
                className={`flex flex-col items-center gap-0.5 rounded-md py-0.5 ${inMonth ? "" : "opacity-30"}`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                    isToday ? "bg-primary text-primary-foreground font-semibold" : "text-foreground"
                  }`}
                >
                  {date.slice(8, 10)}
                </span>
                <div className="flex h-1.5 items-center gap-0.5">
                  {dots.map((item, i) => {
                    const color = itemColor(item, membersById);
                    return <span key={i} className="h-1 w-1 rounded-full" style={{ backgroundColor: color }} />;
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <WidgetLink href="/calendar" className="mt-2">
          Open calendar
        </WidgetLink>
      </CardContent>
    </Card>
  );
}
