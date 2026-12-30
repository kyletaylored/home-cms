import type { CSSProperties } from "react";

/**
 * The background of a row or chip that belongs to someone: a tint of their colour, or a plain fill when nobody
 * owns it. Put `className` and `style` on the element, keep its text `text-foreground`, and always show the person's
 * avatar or name too: colour alone never says who. See "Who owns it" in DESIGN.md.
 */
export function memberFill(color: string | null | undefined): { className: string; style?: CSSProperties } {
  return color ? { className: "member-fill", style: { "--member": color } as CSSProperties } : { className: "bg-card inset-ring inset-ring-border" };
}
