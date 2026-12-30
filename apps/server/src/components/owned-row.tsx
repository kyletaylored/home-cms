import type { ReactNode } from "react";
import { UsersRound } from "lucide-react";
import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { MemberAvatar } from "@/components/member-avatar";
import { memberFill } from "@/components/member-fill";
import { cn } from "@/lib/utils";

/** The part of a member that says whose something is. */
export type Owner = { name: string; avatarColor: string | null };

/**
 * One thing somebody has to do or go to: a task, chore or event, filled with its owner's colour. The avatar comes first
 * (`avatar="start"`), or last in a list that starts with a date (`"end"`). Leave it out only where a heading with the
 * avatar already names the person. Something nobody owns has the plain fill. Done rows lose their fill.
 * `htmlFor` makes the text a label, for a row with a checkbox in `trailing`. `onClick` makes the whole row a button.
 */
export function OwnedRow({
  owner,
  avatar = "start",
  leading,
  title,
  meta,
  trailing,
  done = false,
  compact = false,
  htmlFor,
  onClick,
}: {
  owner: Owner | null | undefined;
  avatar?: "start" | "end" | "none";
  /** Text before the title, such as a date. */
  leading?: ReactNode;
  title: string;
  /** What it is, when it is due and whose it is, in words. */
  meta?: ReactNode;
  /** One control or a short text on the right. */
  trailing?: ReactNode;
  done?: boolean;
  /** For lists where the row is only read, not acted on. */
  compact?: boolean;
  htmlFor?: string;
  onClick?: () => void;
}) {
  const fill = memberFill(owner ? (owner.avatarColor ?? DEFAULT_MEMBER_COLOR) : null);
  const size = compact ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm";
  const face = owner ? (
    <MemberAvatar name={owner.name} avatarColor={owner.avatarColor} className={cn(size, "font-semibold")} />
  ) : (
    avatar === "start" && (
      <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground", size)} aria-hidden>
        <UsersRound className="h-4 w-4" />
      </span>
    )
  );
  const Text = htmlFor ? "label" : "span";
  const body = (
    <>
      {avatar === "start" && face}
      {leading}
      <Text htmlFor={htmlFor} className={cn("min-w-0 flex-1", htmlFor && "cursor-pointer")}>
        <span
          className={cn(
            "line-clamp-2 break-words",
            compact ? "text-[15px] font-medium leading-5" : "text-base font-semibold leading-snug",
            done && "font-normal line-through",
          )}
        >
          {title}
        </span>
        {meta && <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">{meta}</span>}
      </Text>
      {trailing}
      {avatar === "end" && face}
    </>
  );
  const className = cn(
    "flex w-full items-center rounded-md text-left",
    compact ? "min-h-11 gap-2 px-2.5 py-1.5" : "min-h-14 gap-2.5 p-2.5",
    done ? "text-muted-foreground" : cn("text-foreground", fill.className),
  );
  if (!onClick) {
    return (
      <div className={className} style={done ? undefined : fill.style}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cn(className, PRESSABLE)} style={done ? undefined : fill.style}>
      {body}
    </button>
  );
}

/** How a filled row or card shows that it can be pressed: an inner edge under the pointer, a slight press, the focus ring. */
export const PRESSABLE =
  "transition-[transform,box-shadow] hover:inset-ring-2 hover:inset-ring-input active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
