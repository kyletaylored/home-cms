"use client";

import { Plus } from "lucide-react";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import type { CalendarMember } from "../types";
import { isItemDone, itemDotColor, itemMeta } from "../item-meta";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function isoWeekdayLabel(date: string): string {
  const isoWeekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return DAY_LABELS[isoWeekday];
}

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
  className = "grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7",
}: {
  days: string[];
  items: UnifiedCalendarItem[];
  members: CalendarMember[];
  today: string;
  onAddEvent: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
  className?: string;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));

  return (
    <div className={`grid ${className}`}>
      {days.map((date) => {
        const dayItems = items.filter((item) => item.date === date);
        const isToday = date === today;
        return (
          <div
            key={date}
            className={`flex min-h-48 flex-col overflow-hidden rounded-xl border bg-card ${isToday ? "border-primary" : "border-border"}`}
          >
            <div className="flex items-center justify-between p-3 pb-2">
              <span className={`flex items-center gap-2 text-sm font-medium ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                {isoWeekdayLabel(date)}
                <span
                  className={`flex h-7 min-w-7 items-center justify-center rounded-full tabular-nums ${isToday ? "bg-primary px-1 text-primary-foreground" : ""}`}
                >
                  {Number(date.slice(8, 10))}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onAddEvent(date)}
                aria-label={`Add event on ${isoWeekdayLabel(date)}`}
                className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2">
              {dayItems.map((item) => {
                const dot = itemDotColor(item, membersById);
                const done = isItemDone(item);
                const chip = (
                  <div className="flex items-start gap-2">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot ? "" : "bg-muted-foreground/40"}`}
                      style={dot ? { backgroundColor: dot } : undefined}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className={`line-clamp-2 text-sm font-medium ${done ? "text-muted-foreground line-through" : ""}`}>
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{itemMeta(item, membersById)}</p>
                    </div>
                  </div>
                );
                const chipClass = "rounded-lg border bg-secondary/50 px-3 py-2";
                // Only calendar_events rows are editable; meals, tasks and chores aren't.
                return item.kind === "event" && onSelectEvent ? (
                  <button
                    type="button"
                    key={`${item.kind}-${item.id}`}
                    onClick={() => onSelectEvent(item.id)}
                    className={`${chipClass} w-full text-left transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring`}
                  >
                    {chip}
                  </button>
                ) : (
                  <div key={`${item.kind}-${item.id}`} className={chipClass}>
                    {chip}
                  </div>
                );
              })}
              {dayItems.length === 0 && <p className="p-1 text-xs text-muted-foreground">No events</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
