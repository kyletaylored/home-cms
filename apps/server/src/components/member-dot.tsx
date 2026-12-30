import { cn } from "@/lib/utils";

/**
 * The signature "who" marker: a 10px dot in a family member's colour. Pass null for things nobody
 * owns (meals, unassigned items) to get the neutral dot, which follows the theme (NEUTRAL_ITEM_COLOR is
 * its fixed equivalent for places that need a hex value). Always a <span> with an inline
 * background-color, which e2e/family.spec.ts relies on in the calendar legend. See DESIGN.md.
 */
export function MemberDot({ color, className }: { color: string | null | undefined; className?: string }) {
  return (
    <span
      className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full brightness-(--member-dot-brightness)", !color && "bg-muted-foreground/50", className)}
      style={color ? { backgroundColor: color } : undefined}
      aria-hidden
    />
  );
}
