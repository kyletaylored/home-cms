import type { UnifiedCalendarItem } from "@home-cms/shared";
import { DayAddButton, DayCard, DayHeader, dayState } from "@/components/day";
import { memberFill } from "@/components/member-fill";
import { PRESSABLE } from "@/components/owned-row";
import { isItemDone, itemDotColor, itemMeta } from "@/lib/calendar/item-meta";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type CalendarColumnMember = { id: string; name: string; avatarColor: string | null };

function isoWeekdayLabel(date: string): string {
  const isoWeekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return DAY_LABELS[isoWeekday];
}

/**
 * One day of the calendar's day and week views: the shared day card and header, the day's items filled with their owner's
 * colour (title, then a meta line with their name) and, with `onAddEvent`, an add button. Only events open on tap; meals,
 * tasks and chores are read-only here. Done tasks and chores are struck through.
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
  const state = dayState(date, today);
  const weekday = isoWeekdayLabel(date);
  return (
    <DayCard state={state} className="min-h-48">
      <DayHeader weekday={weekday} dayNumber={Number(date.slice(8, 10))} state={state} />
      <div className="flex flex-1 flex-col gap-2">
        {items.map((item) => {
          const done = isItemDone(item);
          const fill = memberFill(done ? null : itemDotColor(item, membersById));
          const className = cn("block w-full rounded-md px-2.5 py-2 text-left text-foreground", fill.className);
          const chip = (
            <>
              <span className={cn("line-clamp-2 break-words text-sm font-semibold", done && "font-normal line-through")}>{item.title}</span>
              <span className="line-clamp-2 text-xs">{itemMeta(item, membersById)}</span>
            </>
          );
          return item.kind === "event" && onSelectEvent ? (
            <button
              type="button"
              key={`${item.kind}-${item.id}`}
              onClick={() => onSelectEvent(item.id)}
              className={cn(className, PRESSABLE, "min-h-(--touch-target)")}
              style={fill.style}
            >
              {chip}
            </button>
          ) : (
            <div key={`${item.kind}-${item.id}`} className={className} style={fill.style}>
              {chip}
            </div>
          );
        })}
        {items.length === 0 && <p className="text-sm text-muted-foreground group-data-[day=today]/day:text-inherit">No events</p>}
      </div>
      {onAddEvent && (
        <DayAddButton onClick={() => onAddEvent(date)} aria-label={`Add event on ${weekday}`}>
          Add event
        </DayAddButton>
      )}
    </DayCard>
  );
}
