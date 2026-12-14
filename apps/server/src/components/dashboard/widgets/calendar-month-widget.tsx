"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { monthGridDates } from "@/lib/calendar/dateRange";
import { resolveItemColor } from "@/lib/calendar/item-color";
import type { UnifiedCalendarItem } from "@home-cms/shared";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

// A glance widget, not an interactive calendar — each day just shows a
// density dot per item (colored by whichever member/kind resolveItemColor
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
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">{monthLabel}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center">
          {DAY_LABELS.map((label, i) => (
            <span key={i} className="text-[10px] font-semibold text-muted-foreground">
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
                className={`flex flex-col items-center gap-0.5 rounded py-0.5 ${inMonth ? "" : "opacity-30"}`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                    isToday ? "bg-primary text-primary-foreground font-semibold" : "text-foreground"
                  }`}
                >
                  {date.slice(8, 10)}
                </span>
                <div className="flex h-1.5 items-center gap-0.5">
                  {dots.map((item, i) => {
                    const color = resolveItemColor(item, membersById).color;
                    return <span key={i} className="h-1 w-1 rounded-full" style={{ backgroundColor: color }} />;
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <Link href="/calendar" className="mt-2 inline-block text-xs font-medium text-primary underline">
          Open calendar
        </Link>
      </CardContent>
    </Card>
  );
}
