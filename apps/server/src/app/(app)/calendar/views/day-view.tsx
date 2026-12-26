"use client";

import type { UnifiedCalendarItem } from "@home-cms/shared";
import { DayColumnsGrid } from "./day-columns-grid";
import type { CalendarMember } from "../types";

export function DayView({
  date,
  items,
  members,
  today,
  onAddEvent,
  onSelectEvent,
}: {
  date: string;
  items: UnifiedCalendarItem[];
  members: CalendarMember[];
  today: string;
  onAddEvent?: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
}) {
  return (
    <DayColumnsGrid
      days={[date]}
      items={items}
      members={members}
      today={today}
      onAddEvent={onAddEvent}
      onSelectEvent={onSelectEvent}
      className="max-w-md grid-cols-1 gap-3"
    />
  );
}
