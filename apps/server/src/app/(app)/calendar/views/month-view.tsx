"use client";

import { MoveHorizontal } from "lucide-react";
import { memberFill } from "@/components/member-fill";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { monthGridDates } from "@/lib/calendar/dateRange";
import type { CalendarMember } from "../types";
import { isItemDone, itemDotColor, itemMeta } from "@/lib/calendar/item-meta";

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
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:hidden">
        <MoveHorizontal className="h-3.5 w-3.5" aria-hidden />
        Scroll sideways to see all 7 days
      </p>
      <div className="overflow-x-auto rounded-lg bg-card">
        <div className="min-w-160">
        <div className="grid grid-cols-7 border-b border-border">
          {DAY_LABELS.map((label) => (
            <div key={label} className="p-2 text-center text-sm font-semibold">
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
              // The cell itself isn't a button: event chips are buttons too, and buttons can't nest. The day number
              // is the button, and its ::after stretches over the cell so a tap anywhere opens the day. Chips sit
              // above that for a mouse; they are too small for a finger, so on touch the tap goes to the day.
              <div
                key={date}
                className={`relative flex min-h-24 cursor-pointer flex-col items-stretch gap-1 border-b border-r border-border p-1.5 text-left last:border-r-0 ${isToday ? "bg-primary-light" : "hover:bg-background"} ${inMonth ? "" : "opacity-50"}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(date)}
                  aria-label={(isToday ? "Today, " : "") + new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                  className={`flex min-h-8 min-w-8 items-center justify-center self-start rounded-full text-base font-bold tabular-nums after:absolute after:inset-0 after:content-[''] ${isToday ? "bg-primary px-1 text-primary-foreground" : ""}`}
                >
                  {Number(date.slice(8, 10))}
                </button>
                <div className="flex flex-col gap-1">
                  {visible.map((item) => {
                    const done = isItemDone(item);
                    const fill = memberFill(done ? null : itemDotColor(item, membersById));
                    const meta = itemMeta(item, membersById);
                    const chipClass = `flex w-full items-center gap-1.5 truncate rounded-sm px-1.5 py-0.5 text-left text-xs font-medium text-foreground ${fill.className} ${done ? "line-through" : ""}`;
                    // No room for a name in a cell this small, so it is in the tooltip and for screen readers.
                    const inner = (
                      <>
                        <span className="truncate">{item.title}</span>
                        <span className="sr-only">, {meta}</span>
                      </>
                    );
                    // Only calendar_events rows are editable; meals, tasks and chores aren't.
                    return item.kind === "event" && onSelectEvent ? (
                      <button
                        type="button"
                        key={`${item.kind}-${item.id}`}
                        onClick={() => onSelectEvent(item.id)}
                        title={meta}
                        className={`${chipClass} relative z-10 pointer-coarse:pointer-events-none kiosk:pointer-events-none hover:inset-ring-2 hover:inset-ring-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
                        style={fill.style}
                      >
                        {inner}
                      </button>
                    ) : (
                      <span key={`${item.kind}-${item.id}`} className={chipClass} style={fill.style}>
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
    </div>
  );
}
