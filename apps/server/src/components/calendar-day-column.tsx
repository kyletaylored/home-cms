import { Plus } from "lucide-react";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { MemberDot } from "@/components/member-dot";
import { isItemDone, itemDotColor, itemMeta } from "@/lib/calendar/item-meta";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type CalendarColumnMember = { id: string; name: string; avatarColor: string | null };

function isoWeekdayLabel(date: string): string {
  const isoWeekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return DAY_LABELS[isoWeekday];
}

/**
 * One day of the calendar's day and week views: weekday and date (a filled circle for today), the day's
 * items as chips (dot, title, meta line) and, with `onAddEvent`, an add button. Only events open on tap; meals, tasks and
 * chores are read-only here. Done tasks and chores are struck through.
 */
export function CalendarDayColumn({
  date,
  today,
  items,
  membersById,
  onAddEvent,
  onSelectEvent,
}: {
  date: string;
  today: string;
  /** Only this day's items. */
  items: UnifiedCalendarItem[];
  membersById: Record<string, CalendarColumnMember | undefined>;
  onAddEvent?: (date: string) => void;
  onSelectEvent?: (eventId: string) => void;
}) {
  const isToday = date === today;
  return (
    <div
      className={cn(
        "flex min-h-48 flex-col overflow-hidden rounded-xl border bg-card",
        isToday ? "border-primary" : "border-border",
      )}
    >
      <div className="flex items-center justify-between p-3 pb-2">
        <span className={cn("flex items-center gap-2 text-sm font-medium", isToday ? "text-primary-text" : "text-muted-foreground")}>
          {isoWeekdayLabel(date)}
          <span
            className={cn(
              "flex h-7 min-w-7 items-center justify-center rounded-full tabular-nums",
              isToday && "bg-primary px-1 text-primary-foreground",
            )}
          >
            {Number(date.slice(8, 10))}
          </span>
          {isToday && <span className="sr-only">, today</span>}
        </span>
        {onAddEvent && (
        <button
          type="button"
          onClick={() => onAddEvent(date)}
          aria-label={`Add event on ${isoWeekdayLabel(date)}`}
          className="flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="h-4 w-4" />
        </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2">
        {items.map((item) => {
          const done = isItemDone(item);
          const chip = (
            <div className="flex items-start gap-2">
              <MemberDot color={itemDotColor(item, membersById)} className="mt-1.5" />
              <div className="min-w-0">
                <p className={cn("line-clamp-2 text-sm font-medium", done && "text-muted-foreground line-through")}>
                  {item.title}
                </p>
                <p className="truncate text-xs text-muted-foreground">{itemMeta(item, membersById)}</p>
              </div>
            </div>
          );
          const chipClass = "rounded-lg border bg-secondary/50 px-3 py-2";
          return item.kind === "event" && onSelectEvent ? (
            <button
              type="button"
              key={`${item.kind}-${item.id}`}
              onClick={() => onSelectEvent(item.id)}
              className={`${chipClass} min-h-(--touch-target) w-full text-left transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring`}
            >
              {chip}
            </button>
          ) : (
            <div key={`${item.kind}-${item.id}`} className={chipClass}>
              {chip}
            </div>
          );
        })}
        {items.length === 0 && <p className="p-1 text-xs text-muted-foreground">No events</p>}
      </div>
    </div>
  );
}
