"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MemberDot } from "@/components/member-dot";

const chipVariants = cva(
  "inline-flex min-h-(--touch-target) min-w-(--touch-target) shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      size: {
        default: "h-9",
        // Kiosk and Kids Mode: 56px tap target.
        kiosk: "h-14 px-5 text-base",
      },
      pressed: {
        true: "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
        false: "border-input bg-background hover:bg-accent hover:text-accent-foreground",
      },
    },
    defaultVariants: { size: "default", pressed: false },
  },
);

export interface FilterChipProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "onClick" | "aria-pressed">,
    Pick<VariantProps<typeof chipVariants>, "size"> {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  /** A family member's colour: adds their <MemberDot>. Pass null for "unassigned". Leave undefined for tag chips. */
  memberColor?: string | null;
  /** How many items match. Shown after the label. */
  count?: number;
}

/**
 * A toggle that narrows a list. Selected state is aria-pressed plus a filled chip (never colour alone:
 * the fill also changes the text colour). Colour on a chip means a person, so only member chips carry a
 * dot; tag chips have none.
 */
const FilterChip = React.forwardRef<HTMLButtonElement, FilterChipProps>(
  ({ pressed, onPressedChange, memberColor, count, size, className, children, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(chipVariants({ size, pressed }), className)}
      {...props}
    >
      {memberColor !== undefined && <MemberDot color={memberColor} className={pressed ? "ring-2 ring-primary-foreground" : undefined} />}
      <span>{children}</span>
      {count !== undefined && (
        <span className={cn("text-xs tabular-nums", pressed ? "text-primary-foreground/80" : "text-muted-foreground")}>{count}</span>
      )}
    </button>
  ),
);
FilterChip.displayName = "FilterChip";

/** Wraps chips in a labelled group and adds "Clear filters" while any chip is on. */
function FilterChipGroup({
  label,
  activeCount,
  onClear,
  size,
  className,
  children,
}: {
  /** Names the group for screen readers, such as "Filter by person". */
  label: string;
  activeCount: number;
  onClear: () => void;
  size?: "default" | "kiosk";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
      {activeCount > 0 && (
        <button
          type="button"
          onClick={onClear}
          className={cn(
            "inline-flex min-h-(--touch-target) items-center gap-1 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            size === "kiosk" ? "h-14 text-base" : "h-9",
          )}
        >
          <X className="h-4 w-4" aria-hidden />
          Clear filters
        </button>
      )}
    </div>
  );
}

export { FilterChip, FilterChipGroup, chipVariants };
