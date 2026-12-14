"use client";

import { Plus } from "lucide-react";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { resolveItemColor } from "@/lib/calendar/item-color";
import type { CalendarMember } from "../types";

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
            className="flex min-h-[200px] flex-col overflow-hidden rounded-[14px] border bg-card"
            style={{ borderColor: isToday ? "var(--primary)" : "var(--border)" }}
          >
            <div className="flex items-center justify-between p-2.5 pb-2">
              {isToday ? (
                <span className="inline-flex flex-col items-center rounded-lg bg-primary px-2.5 py-1 text-primary-foreground">
                  <span className="text-[9px] font-bold uppercase">{isoWeekdayLabel(date)}</span>
                  <span className="text-xl font-bold leading-none">{date.slice(8, 10)}</span>
                </span>
              ) : (
                <span className="text-xs font-semibold text-muted-foreground">
                  {isoWeekdayLabel(date)} {date.slice(5)}
                </span>
              )}
              <button
                type="button"
                onClick={() => onAddEvent(date)}
                aria-label={`Add event on ${isoWeekdayLabel(date)}`}
                className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-1.5">
              {dayItems.map((item) => {
                const itemColor = resolveItemColor(item, membersById);
                const memberId = item.kind === "meal" ? null : item.memberId;
                const member = memberId ? membersById[memberId] : undefined;
                const chip = (
                  <>
                    <p className="text-[9px] font-bold uppercase" style={{ color: itemColor.color }}>
                      {itemColor.label}
                      {member ? ` · ${member.name}` : ""}
                    </p>
                    <p className="truncate text-xs font-semibold">{item.title}</p>
                    {item.kind === "meal" && (
                      <p className="truncate text-[10px] text-muted-foreground">{item.mealSlot}</p>
                    )}
                    {item.kind === "task" && item.completed && (
                      <p className="text-[10px] text-muted-foreground">Done</p>
                    )}
                    {item.kind === "chore" && item.done && (
                      <p className="text-[10px] text-muted-foreground">Done</p>
                    )}
                  </>
                );
                const chipClass = "rounded-[7px] border-l-[3px] px-2 py-1.5";
                const chipStyle = { backgroundColor: itemColor.bg, borderLeftColor: itemColor.color };
                // Only calendar_events rows are editable; meals, tasks and chores aren't.
                return item.kind === "event" && onSelectEvent ? (
                  <button
                    type="button"
                    key={`${item.kind}-${item.id}`}
                    onClick={() => onSelectEvent(item.id)}
                    className={`${chipClass} w-full text-left hover:brightness-95`}
                    style={chipStyle}
                  >
                    {chip}
                  </button>
                ) : (
                  <div key={`${item.kind}-${item.id}`} className={chipClass} style={chipStyle}>
                    {chip}
                  </div>
                );
              })}
              {dayItems.length === 0 && <p className="p-1 text-xs text-muted-foreground">Nothing</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
