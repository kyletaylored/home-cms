"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import type { ShoppingItem } from "@home-cms/shared";
import { Badge } from "@/components/ui/badge";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { cn } from "@/lib/utils";

/**
 * One group on the shopping list ("Need to buy", "Check pantry"): a collapsible card with a picked-up
 * count and tall rows that toggle on tap. Checked state lives with the caller, keyed by item name.
 */
export function ShoppingGroup({
  title,
  help,
  items,
  checked,
  onToggle,
}: {
  title: string;
  help?: string;
  items: ShoppingItem[];
  checked: Record<string, boolean>;
  onToggle: (name: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const pickedUp = items.filter((item) => checked[item.name]).length;

  return (
    <div data-testid="shopping-section" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-h-(--touch-target) items-center gap-2 text-base font-medium"
        >
          {title}
          <span className="text-sm font-normal tabular-nums text-muted-foreground">{items.length}</span>
          {/* The visible count sits in the aria-hidden toggle beside the tooltip; say it here for screen readers. */}
          <span className="sr-only">, {pickedUp} picked up</span>
        </button>
        {help && <InfoTooltip>{help}</InfoTooltip>}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          tabIndex={-1}
          aria-hidden
          className="flex flex-1 items-center justify-end gap-2 self-stretch text-xs text-muted-foreground"
        >
          {pickedUp} picked up
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>
      {open && (
        <ul>
          {items.map((item, i) => {
            const isChecked = !!checked[item.name];
            return (
              <li key={item.name} className={i > 0 ? "border-t border-border" : undefined}>
                <button
                  type="button"
                  onClick={() => onToggle(item.name)}
                  aria-pressed={isChecked}
                  className="flex min-h-14 w-full items-center gap-4 px-4 py-4 text-left hover:bg-secondary/50"
                >
                  {/* A drawn checkbox, not a Radix Checkbox: that renders a <button>, and a button inside the row
                      button is invalid HTML and broke hydration (React #418). The row's aria-pressed carries the state. */}
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md border border-primary",
                      isChecked && "bg-primary text-primary-foreground",
                    )}
                  >
                    {isChecked && <Check className="h-4 w-4" />}
                  </span>
                  <span
                    className={cn(
                      "flex-1 text-base",
                      isChecked && "text-muted-foreground line-through",
                    )}
                  >
                    {item.name} — {item.quantity}
                  </span>
                  {item.ambiguous && (
                    <Badge variant="outline" className="font-normal text-muted-foreground">
                      check amount
                    </Badge>
                  )}
                </button>
              </li>
            );
          })}
          {items.length === 0 && (
            <li className="px-4 py-4 text-sm text-muted-foreground">Nothing in this list yet.</li>
          )}
        </ul>
      )}
    </div>
  );
}
