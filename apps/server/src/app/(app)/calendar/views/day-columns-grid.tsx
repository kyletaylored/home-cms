"use client";

import type { UnifiedCalendarItem } from "@home-cms/shared";
import type { CalendarMember } from "../types";
import { dayState, weekColumns } from "@/components/day";
import { ScrollToToday } from "@/components/scroll-to-today";
import { CalendarDayColumn } from "@/components/calendar-day-column";

// Shared day-column renderer behind both the day view (a single date) and
// the week view (7 dates) — the card/chip layout is identical either way,
// only the number of columns differs.
export function DayColumnsGrid({
  days,
  items,
  members,
  today,
  onAddEvent,
  onSelectEvent,
  className = "grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-(--week)",
}: {
  days: string[];
  items: UnifiedCalendarItem[];
  members: CalendarMember[];
  today: string;
  onAddEvent?: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
  className?: string;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));

  return (
    <div className={`grid ${className}`} style={weekColumns(days.map((date) => dayState(date, today)))}>
      <ScrollToToday />
      {days.map((date) => (
        <CalendarDayColumn
          key={date}
          date={date}
          today={today}
          items={items.filter((item) => item.date === date)}
          membersById={membersById}
          onAddEvent={onAddEvent}
          onSelectEvent={onSelectEvent}
        />
      ))}
    </div>
  );
}
