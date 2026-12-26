"use client";

import { EmptyState } from "@/components/empty-state";
import { MemberDot } from "@/components/member-dot";
import { Plus } from "lucide-react";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import type { CalendarMember } from "../types";
import { isItemDone, itemDotColor, itemMeta } from "@/lib/calendar/item-meta";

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
      {onAddEvent && (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onAddEvent(days.includes(today) ? today : days[0])}
          className="inline-flex h-9 min-h-(--touch-target) items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="h-4 w-4" />
          Add event
        </button>
      </div>
      )}
      {days.map((date) => {
        const dayItems = items.filter((item) => item.date === date);
        if (!dayItems.length) return null;
        const isToday = date === today;
        return (
          <div key={date} className="flex gap-3">
            <div className="w-16 shrink-0 pt-1 text-right">
              <p className={`text-sm font-medium tabular-nums ${isToday ? "text-primary" : ""}`}>{date.slice(8, 10)}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
              </p>
            </div>
            <div className={`flex-1 space-y-2 border-l pl-3 ${isToday ? "border-primary" : "border-border"}`} >
              {dayItems.map((item) => {
                const dot = itemDotColor(item, membersById);
                const done = isItemDone(item);
                const row = (
                  <>
                    <MemberDot color={dot} />
                    <span className={`flex-1 truncate text-sm font-medium ${done ? "text-muted-foreground line-through" : ""}`}>
                      {item.title}
                    </span>
                    <span className="text-xs text-muted-foreground">{itemMeta(item, membersById)}</span>
                  </>
                );
                const rowClass = "flex items-center gap-2 rounded-lg border bg-secondary/50 px-3 py-2";
                // Only calendar_events rows are editable; meals, tasks and chores aren't.
                return item.kind === "event" && onSelectEvent ? (
                  <button
                    type="button"
                    key={`${item.kind}-${item.id}`}
                    onClick={() => onSelectEvent(item.id)}
                    className={`${rowClass} min-h-(--touch-target) w-full text-left transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring`}
                  >
                    {row}
                  </button>
                ) : (
                  <div key={`${item.kind}-${item.id}`} className={rowClass}>
                    {row}
                  </div>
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
