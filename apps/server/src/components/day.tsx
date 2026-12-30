import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export type DayState = "past" | "today" | "upcoming";

/** Where a day (YYYY-MM-DD) stands next to the household's today. */
export function dayState(date: string, today: string): DayState {
  return date === today ? "today" : date < today ? "past" : "upcoming";
}

/**
 * One day of a week, in the planner and the calendar. Today is a solid accent card with the word "Today"; the others are
 * plain cards. Inside it, a chip is `bg-background` on a plain day and `bg-card` on today: use memberFill(), or
 * `group-data-[day=today]/day:` for anything else that has to change on the solid colour. See "Days" in DESIGN.md.
 */
export function DayCard({ state, className, ...props }: { state: DayState } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-day={state}
      className={cn(
        "group/day flex scroll-mt-4 flex-col gap-3 overflow-hidden rounded-lg p-3",
        state === "today" ? "bg-primary-strong text-primary-strong-foreground" : "bg-card",
        className,
      )}
      {...props}
    />
  );
}

/** Weekday, a large date and, on today, the word "Today". */
export function DayHeader({
  weekday,
  dayNumber,
  state,
}: {
  weekday: string;
  dayNumber: number;
  state: DayState;
}) {
  return (
    <div className="flex min-h-10 items-center gap-x-2">
      <span className="text-[15px] font-semibold">{weekday}</span>
      <span className={cn("text-[2rem] font-bold leading-[2.375rem] tabular-nums", state === "past" && "text-muted-foreground")}>
        {dayNumber}
      </span>
      {state === "today" && <span className="ml-auto text-sm font-semibold">Today</span>}
    </div>
  );
}

/** A week's columns, with today wider than the rest. Put the result in `style` and `xl:grid-cols-(--week)` in the class. */
export function weekColumns(states: DayState[]): CSSProperties {
  return { "--week": states.map((state) => `minmax(0, ${state === "today" ? 1.7 : 1}fr)`).join(" ") } as CSSProperties;
}

/** The button at the bottom of a day that adds something to it. Give it an aria-label that names the day. */
export function DayAddButton({ children, ...props }: { "aria-label": string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="mt-auto flex h-11 min-h-(--touch-target) items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-input bg-card text-sm font-semibold text-foreground transition-[color,background-color,transform] hover:bg-secondary active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[day=today]/day:border-transparent group-data-[day=today]/day:focus-visible:ring-primary-strong-foreground group-data-[day=today]/day:focus-visible:ring-offset-2 group-data-[day=today]/day:focus-visible:ring-offset-primary-strong"
      {...props}
    >
      <Plus className="h-4 w-4" aria-hidden />
      {children}
    </button>
  );
}
