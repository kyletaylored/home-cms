"use client";

import type { UnifiedCalendarItem } from "@home-cms/shared";
import { monthGridDates } from "@/lib/calendar/dateRange";
import type { CalendarMember } from "../types";
import { isItemDone, itemDotColor } from "../item-meta";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_VISIBLE_PER_DAY = 3;

export function MonthView({
  anchorDate,
  items,
  members,
  today,
  onSelectDate,
  onSelectEvent,
}: {
  anchorDate: string;
  items: UnifiedCalendarItem[];
  members: CalendarMember[];
  today: string;
  onSelectDate: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));
  const days = monthGridDates(anchorDate);
  const currentMonth = anchorDate.slice(0, 7);

  return (
    // Fixed at 7 columns (the calendar metaphor doesn't collapse to fewer),
    // so a narrow viewport scrolls horizontally instead of cramming each
    // day cell down to illegibility — min-w-160 keeps every cell at a
    // readable ~90px+ even on a phone-width screen.
    <div className="overflow-x-auto rounded-xl border bg-card">
      <div className="min-w-160">
        <div className="grid grid-cols-7 border-b border-border">
          {DAY_LABELS.map((label) => (
            <div key={label} className="p-2 text-center text-xs font-medium text-muted-foreground">
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((date) => {
            const dayItems = items.filter((item) => item.date === date);
            const isToday = date === today;
            const inMonth = date.slice(0, 7) === currentMonth;
            const visible = dayItems.slice(0, MAX_VISIBLE_PER_DAY);
            const hiddenCount = dayItems.length - visible.length;
            return (
              // The cell itself isn't a button: event chips are buttons too, and buttons can't nest.
              // The day number is the keyboard-reachable control; clicking empty cell space also opens the day.
              <div
                key={date}
                onClick={() => onSelectDate(date)}
                className={`flex min-h-24 cursor-pointer flex-col items-stretch gap-1 border-b border-r border-border p-1.5 text-left last:border-r-0 hover:bg-secondary/50 ${
                  inMonth ? "" : "opacity-40"
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDate(date);
                  }}
                  aria-label={new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                  className={`flex min-h-8 min-w-8 items-center justify-center self-start rounded-full text-xs font-medium tabular-nums ${isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                >
                  {Number(date.slice(8, 10))}
                </button>
                <div className="flex flex-col gap-0.5">
                  {visible.map((item) => {
                    const dot = itemDotColor(item, membersById);
                    const done = isItemDone(item);
                    const chipClass = `flex w-full items-center gap-1.5 truncate rounded-md px-1 py-0.5 text-left text-xs ${done ? "text-muted-foreground line-through" : ""}`;
                    const inner = (
                      <>
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${dot ? "" : "bg-muted-foreground/40"}`}
                          style={dot ? { backgroundColor: dot } : undefined}
                          aria-hidden
                        />
                        <span className="truncate">{item.title}</span>
                      </>
                    );
                    // Only calendar_events rows are editable; meals, tasks and chores aren't.
                    return item.kind === "event" && onSelectEvent ? (
                      <button
                        type="button"
                        key={`${item.kind}-${item.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectEvent(item.id);
                        }}
                        className={`${chipClass} transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring`}
                      >
                        {inner}
                      </button>
                    ) : (
                      <span key={`${item.kind}-${item.id}`} className={chipClass}>
                        {inner}
                      </span>
                    );
                  })}
                  {hiddenCount > 0 && (
                    <span className="text-xs text-muted-foreground">+{hiddenCount} more</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
