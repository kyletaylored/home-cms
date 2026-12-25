import { useId } from "react";
import { Check, Home, SkipForward, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberDot } from "@/components/member-dot";

/**
 * One chore as a large tap target (96px tall). Tapping marks it done; a done chore is struck through
 * with a check, disabled, and keeps its owner's dot. When `onUndo` is passed for a done chore, a
 * separate Undo button sits beside the disabled card so accidental taps on a shared screen can be
 * reversed without making the whole card tappable again. The reward text ("10 pts · $1.00") is
 * passed in already formatted so the card does no data work.
 */
export function ChoreCard({
  name,
  icon,
  reward,
  meta,
  color,
  done,
  celebrating = false,
  onTap,
  onUndo,
  undoing = false,
  onSkipTurn,
  skipping = false,
}: {
  name: string;
  icon: string | null;
  reward: string;
  /** Optional secondary metadata (e.g. "Taking turns · Next: Sam"). */
  meta?: string | null;
  /** The assignee's colour, or null for an "Anyone" chore. */
  color: string | null;
  done: boolean;
  celebrating?: boolean;
  onTap: () => void;
  /** When provided on a done chore, renders a sibling Undo button. */
  onUndo?: () => void;
  undoing?: boolean;
  /** When provided on a rotating chore, renders a sibling Skip turn button. */
  onSkipTurn?: () => void;
  skipping?: boolean;
}) {
  const nameId = useId();

  if (done && onUndo) {
    return (
      <div className="flex min-h-24 w-full items-center gap-2 rounded-xl border border-border bg-card pr-3 shadow-sm">
        <button
          type="button"
          onClick={onTap}
          disabled
          aria-pressed
          className="flex min-h-24 min-w-0 flex-1 cursor-default items-center gap-4 p-4 text-left"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-secondary text-3xl">
            <Check className="h-5 w-5 text-primary" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-base font-medium text-muted-foreground line-through">
              {color && <MemberDot color={color} />}
              <span id={nameId} className="truncate">{name}</span>
            </p>
            <p className="mt-1 text-sm tabular-nums text-muted-foreground">{reward}</p>
            {meta && <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>}
          </div>
        </button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={undoing}
          onClick={onUndo}
          aria-describedby={nameId}
          className="shrink-0"
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
          Undo
        </Button>
      </div>
    );
  }

  if (!done && onSkipTurn) {
    return (
      <div
        className={cn(
          "flex min-h-24 w-full items-center gap-2 rounded-xl border border-border bg-card pr-3 shadow-sm transition-colors hover:bg-secondary/60",
          celebrating && "animate-chore-pop",
        )}
      >
        <button
          type="button"
          onClick={onTap}
          aria-pressed={false}
          className="flex min-h-24 min-w-0 flex-1 items-center gap-4 p-4 text-left"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-secondary text-3xl">
            {icon ?? "🧹"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-base font-medium">
              {color && <MemberDot color={color} />}
              <span id={nameId} className="truncate">{name}</span>
            </p>
            <p className="mt-1 text-sm tabular-nums text-muted-foreground">{reward}</p>
            {meta && <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>}
          </div>
        </button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={skipping}
          onClick={onSkipTurn}
          aria-describedby={nameId}
          className="min-h-(--touch-target) shrink-0"
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
          Skip turn
        </Button>
      </div>
    );
  }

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
        {meta && <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>}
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
