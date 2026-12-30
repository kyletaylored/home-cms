import { useId } from "react";
import { Check, Home, SkipForward, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MemberAvatar } from "@/components/member-avatar";
import { memberFill } from "@/components/member-fill";
import { PRESSABLE } from "@/components/owned-row";

/**
 * One chore as a large tap target (96px tall), filled with its owner's colour, with an empty box on the right that says it
 * can be ticked off. Tapping marks it done: the fill goes, the name is struck through and the box fills. `onUndo` and
 * `onSkipTurn` add a separate button beside it, so a stray tap on a shared screen can be reversed without making the whole
 * card tappable again. The reward text ("10 pts · $1.00") is passed in already formatted so the card does no data work.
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
  const fill = memberFill(color);
  const sideAction =
    done && onUndo ? (
      <Button type="button" variant="outline" size="sm" loading={undoing} onClick={onUndo} aria-describedby={nameId} className="shrink-0">
        <Undo2 className="h-4 w-4" aria-hidden="true" />
        Undo
      </Button>
    ) : !done && onSkipTurn ? (
      <Button type="button" variant="outline" size="sm" loading={skipping} onClick={onSkipTurn} aria-describedby={nameId} className="shrink-0">
        <SkipForward className="h-4 w-4" aria-hidden="true" />
        Skip turn
      </Button>
    ) : null;

  return (
    <div
      className={cn(
        "flex min-h-24 w-full flex-wrap items-center rounded-lg text-foreground",
        // The card lies on the page, so an "Anyone" chore needs the card colour to be seen.
        done ? "bg-card/50" : color ? fill.className : "bg-card",
        sideAction && "pr-3",
        celebrating && "animate-chore-pop",
      )}
      style={done ? undefined : fill.style}
    >
      <button
        type="button"
        onClick={onTap}
        disabled={done}
        aria-pressed={done}
        className={cn("flex min-h-24 min-w-0 flex-1 basis-52 items-center gap-3 rounded-lg p-4 text-left disabled:cursor-default", !done && PRESSABLE)}
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-card text-3xl" aria-hidden>
          {icon ?? "🧹"}
        </span>
        <span className="min-w-0 flex-1">
          <span
            id={nameId}
            className={cn("line-clamp-2 break-words text-lg font-semibold leading-snug", done && "font-normal text-muted-foreground line-through")}
          >
            {name}
          </span>
          <span className={cn("mt-1 block text-sm tabular-nums", done && "text-muted-foreground")}>{reward}</span>
          {meta && <span className={cn("mt-0.5 block text-xs", done && "text-muted-foreground")}>{meta}</span>}
        </span>
        {/* Drawn, not a Checkbox: that is a button, and this whole card already is one. aria-pressed carries the state. */}
        <span
          aria-hidden
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-primary bg-card",
            done && "bg-primary text-primary-foreground",
          )}
        >
          {done && <Check className="h-7 w-7" strokeWidth={3} />}
        </span>
      </button>
      {/* Under the chore when there is no room beside it, so the name keeps its width. */}
      {sideAction && <div className="py-3 pl-4">{sideAction}</div>}
    </div>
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
    <div className="mb-3 flex items-center gap-3">
      {anyone ? (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
          <Home className="h-4 w-4" />
        </span>
      ) : avatarColor !== undefined ? (
        <MemberAvatar name={title} avatarColor={avatarColor} className="h-10 w-10 text-base font-semibold" />
      ) : null}
      <h2 className="text-xl font-bold">{title}</h2>
      <span className="text-sm tabular-nums text-muted-foreground">{count}</span>
    </div>
  );
}
