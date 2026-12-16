import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface ListItemProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Avatar, icon or `<MemberDot>`. */
  leading?: React.ReactNode;
  title: React.ReactNode;
  /** Secondary text under the title (muted). */
  description?: React.ReactNode;
  /** Meta text, a count or one action on the right. */
  trailing?: React.ReactNode;
  /** Renders the row as a link or button (pass `href` or `onClick`) with hover and the focus ring. */
  href?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  /** Taller rows for kiosk mode and Kids Mode (56px). */
  kiosk?: boolean;
}

const ROW =
  "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm min-h-11 data-[kiosk=true]:min-h-14";
const INTERACTIVE =
  "transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * One row of a list. Static by default (a `div`); give it `href` for a link or `onClick` for a button
 * and it gets the hover step and focus ring. Wrap each row in an `li` inside a `ul`. A trailing action
 * inside an interactive row would nest controls, so keep `trailing` as text there.
 */
function ListItem({ leading, title, description, trailing, href, onClick, kiosk, className, ...props }: ListItemProps) {
  const body = (
    <>
      {leading && <span className="flex shrink-0 items-center">{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{title}</span>
        {description && <span className="block truncate text-xs text-muted-foreground">{description}</span>}
      </span>
      {trailing && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{trailing}</span>}
    </>
  );
  const common = { "data-slot": "list-item", "data-kiosk": kiosk ? "true" : undefined } as const;
  if (href) {
    return (
      <Link href={href} className={cn(ROW, INTERACTIVE, className)} {...common} {...(props as Omit<React.HTMLAttributes<HTMLAnchorElement>, "onClick">)}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(ROW, INTERACTIVE, className)}
        {...common}
        {...(props as React.HTMLAttributes<HTMLButtonElement>)}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={cn(ROW, className)} {...common} {...props}>
      {body}
    </div>
  );
}

export { ListItem };
