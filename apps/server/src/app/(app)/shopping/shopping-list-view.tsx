"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import type { ShoppingList, ShoppingItem } from "@home-cms/shared";
import { Badge } from "@/components/ui/badge";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { cn } from "@/lib/utils";

function Section({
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
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-[18px] py-3.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex items-center gap-2 text-[15px] font-bold"
        >
          {title}
          <Badge className="border-none bg-secondary text-foreground hover:bg-secondary">
            {items.length}
          </Badge>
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
                  className="flex min-h-14 w-full items-center gap-3.5 px-[18px] py-[15px] text-left hover:bg-secondary/50"
                >
                  {/* A drawn checkbox, not a Radix Checkbox: that renders a <button>, and a button inside the row
                      button is invalid HTML and broke hydration (React #418). The row's aria-pressed carries the state. */}
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md border border-primary shadow",
                      isChecked && "bg-primary text-primary-foreground",
                    )}
                  >
                    {isChecked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span
                    className={cn(
                      "flex-1 text-[15px]",
                      isChecked && "text-muted-foreground line-through",
                    )}
                  >
                    {item.name} — {item.quantity}
                  </span>
                  {item.ambiguous && (
                    <Badge className="border-none bg-amber-100 text-amber-800 hover:bg-amber-100">
                      check amount
                    </Badge>
                  )}
                </button>
              </li>
            );
          })}
          {items.length === 0 && (
            <li className="px-[18px] py-4 text-sm text-muted-foreground">Nothing here.</li>
          )}
        </ul>
      )}
    </div>
  );
}

export function ShoppingListView({ list }: { list: ShoppingList }) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  function toggle(name: string) {
    setChecked((c) => ({ ...c, [name]: !c[name] }));
  }

  return (
    <div className="space-y-4">
      <Section
        title="Need to buy"
        help="Perishables and fresh ingredients this week's meals require — things you likely don't already have on hand."
        items={list.needToBuy}
        checked={checked}
        onToggle={toggle}
      />
      <Section
        title="Check pantry"
        help="Shelf-stable staples (oils, spices, grains, canned goods) — check what you already have before adding these to your cart."
        items={list.checkPantry}
        checked={checked}
        onToggle={toggle}
      />
    </div>
  );
}
