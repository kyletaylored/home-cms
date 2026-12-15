"use client";

import { Plus } from "lucide-react";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { resolveItemColor } from "@/lib/calendar/item-color";
import type { CalendarMember } from "../types";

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
  onAddEvent: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
}) {
  const membersById = Object.fromEntries(members.map((m) => [m.id, m]));

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onAddEvent(days.includes(today) ? today : days[0])}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-secondary"
        >
          <Plus className="h-4 w-4" />
          Add event
        </button>
      </div>
      {days.map((date) => {
        const dayItems = items.filter((item) => item.date === date);
        if (!dayItems.length) return null;
        const isToday = date === today;
        return (
          <div key={date} className="flex gap-3">
            <div className="w-16 shrink-0 pt-1 text-right">
              <p className={`text-sm font-bold ${isToday ? "text-primary" : ""}`}>{date.slice(8, 10)}</p>
              <p className="text-[10px] uppercase text-muted-foreground">
                {new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
              </p>
            </div>
            <div className="flex-1 space-y-1.5 border-l-2 pl-3" style={{ borderColor: isToday ? "var(--primary)" : "var(--border)" }}>
              {dayItems.map((item) => {
                const itemColor = resolveItemColor(item, membersById);
                const memberId = item.kind === "meal" ? null : item.memberId;
                const member = memberId ? membersById[memberId] : undefined;
                const row = (
                  <>
                    <span className="text-[9px] font-bold uppercase" style={{ color: itemColor.color }}>
                      {itemColor.label}
                    </span>
                    <span className="flex-1 truncate text-xs font-semibold">{item.title}</span>
                    {member && <span className="text-[10px] text-muted-foreground">{member.name}</span>}
                    {((item.kind === "task" && item.completed) || (item.kind === "chore" && item.done)) && (
                      <span className="text-[10px] text-muted-foreground">Done</span>
                    )}
                  </>
                );
                const rowClass = "flex items-center gap-2 rounded-[7px] border-l-[3px] px-2 py-1.5";
                const rowStyle = { backgroundColor: itemColor.bg, borderLeftColor: itemColor.color };
                // Only calendar_events rows are editable; meals, tasks and chores aren't.
                return item.kind === "event" && onSelectEvent ? (
                  <button
                    type="button"
                    key={`${item.kind}-${item.id}`}
                    onClick={() => onSelectEvent(item.id)}
                    className={`${rowClass} w-full text-left hover:brightness-95`}
                    style={rowStyle}
                  >
                    {row}
                  </button>
                ) : (
                  <div key={`${item.kind}-${item.id}`} className={rowClass} style={rowStyle}>
                    {row}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {days.every((date) => !items.some((item) => item.date === date)) && (
        <p className="p-4 text-center text-sm text-muted-foreground">Nothing in this range.</p>
      )}
    </div>
  );
}
