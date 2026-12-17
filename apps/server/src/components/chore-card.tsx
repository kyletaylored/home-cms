import { Check, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberDot } from "@/components/member-dot";

/**
 * One chore as a large tap target (96px tall). Tapping marks it done; a done chore is struck through
 * with a check, disabled, and keeps its owner's dot. The reward text ("10 pts · $1.00") is passed in
 * already formatted so the card does no data work.
 */
export function ChoreCard({
  name,
  icon,
  reward,
  color,
  done,
  celebrating = false,
  onTap,
}: {
  name: string;
  icon: string | null;
  reward: string;
  /** The assignee's colour, or null for an "Anyone" chore. */
  color: string | null;
  done: boolean;
  celebrating?: boolean;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={done}
      aria-pressed={done}
      className={cn(
        "flex min-h-24 w-full items-center gap-4 rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:bg-secondary/60 disabled:cursor-default disabled:hover:bg-card",
        celebrating && "animate-chore-pop",
      )}
    >
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-secondary text-3xl">
        {done ? <Check className="h-5 w-5 text-primary" /> : (icon ?? "🧹")}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("flex items-center gap-2 text-base font-medium", done && "text-muted-foreground line-through")}>
          {color && <MemberDot color={color} />}
          <span className="truncate">{name}</span>
        </p>
        <p className="mt-1 text-sm tabular-nums text-muted-foreground">{reward}</p>
      </div>
    </button>
  );
}

/**
 * The heading above a group of chores: the member's avatar and name with a count, or the house icon and
 * "Anyone" for chores nobody owns. Omit `name` and `avatarColor` for a plain heading such as "Done today".
 */
export function ChoreGroupHeader({
  title,
  count,
  avatarColor,
  anyone = false,
}: {
  title: string;
  count: number;
  avatarColor?: string | null;
  anyone?: boolean;
}) {
  return (
    <div className="mb-4 flex items-center gap-3 border-b border-border pb-3">
      {anyone ? (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <Home className="h-4 w-4" />
        </span>
      ) : avatarColor !== undefined ? (
        <MemberAvatar name={title} avatarColor={avatarColor} className="h-8 w-8 text-xs" />
      ) : null}
      <h2 className="text-base font-medium">{title}</h2>
      <span className="text-sm tabular-nums text-muted-foreground">{count}</span>
    </div>
  );
}
