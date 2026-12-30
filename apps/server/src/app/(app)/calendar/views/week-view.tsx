"use client";

import type { UnifiedCalendarItem } from "@home-cms/shared";
import { addDays } from "@/lib/calendar/dateRange";
import { DayColumnsGrid } from "./day-columns-grid";
import type { CalendarMember } from "../types";

export function WeekView({
  weekStart,
  items,
  members,
  today,
  onAddEvent,
  onSelectEvent,
}: {
  weekStart: string;
  items: UnifiedCalendarItem[];
  members: CalendarMember[];
  today: string;
  onAddEvent?: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <DayColumnsGrid
      days={days}
      items={items}
      members={members}
      today={today}
      onAddEvent={onAddEvent}
      onSelectEvent={onSelectEvent}
      className="grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-(--week)"
    />
  );
}
