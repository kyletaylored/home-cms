"use client";

import { EmptyState } from "@/components/empty-state";
import { OwnedRow } from "@/components/owned-row";
import { cn } from "@/lib/utils";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import type { CalendarMember } from "../types";
import { isItemDone, itemMeta } from "@/lib/calendar/item-meta";

// Chronological, grouped by date. UnifiedCalendarItem only carries a plain
// `date`, not a time-of-day, for meal/task/chore kinds — so this groups by
// day rather than claiming a precise same-day ordering the data doesn't
// support. The "today" group is marked distinctly, standing in for a
// current-time marker until per-item times are available.
export function AgendaView({
  days,
  items,
  members,
  today,
  onAddEvent,
  onSelectEvent,
}: {
  days: string[];
  items: UnifiedCalendarItem[];
  members: CalendarMember[];
  today: string;
  onAddEvent?: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));

  return (
    <div className="space-y-3">
      {days.map((date) => {
        const dayItems = items.filter((item) => item.date === date);
        if (!dayItems.length) return null;
        const isToday = date === today;
        return (
          <div key={date} className="flex gap-3">
            <div
              className={cn(
                "flex w-16 shrink-0 flex-col items-center self-start rounded-md py-1.5",
                isToday ? "bg-primary-strong text-primary-strong-foreground" : "bg-card",
              )}
            >
              <span className="text-xs font-semibold">
                {new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
              </span>
              <span className="text-2xl font-bold leading-7 tabular-nums">{Number(date.slice(8, 10))}</span>
              {isToday && <span className="text-xs font-semibold">Today</span>}
            </div>
            <div className="min-w-0 flex-1 space-y-2 rounded-lg bg-card p-2">
              {dayItems.map((item) => {
                const member = item.kind !== "meal" && item.memberId ? membersById[item.memberId] : undefined;
                return (
                  <OwnedRow
                    key={`${item.kind}-${item.id}`}
                    owner={member}
                    title={item.title}
                    meta={itemMeta(item, membersById)}
                    done={isItemDone(item)}
                    // Only calendar_events rows are editable; meals, tasks and chores aren't.
                    onClick={item.kind === "event" && onSelectEvent ? () => onSelectEvent(item.id) : undefined}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
      {days.every((date) => !items.some((item) => item.date === date)) && (
        <EmptyState title="No events in this range" description={onAddEvent ? "Add an event to see it here" : undefined} />
      )}
    </div>
  );
}
