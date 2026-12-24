"use client";

import { useState } from "react";
import type { ShoppingList } from "@home-cms/shared";
import { ShoppingGroup } from "@/components/shopping-group";

export function ShoppingListView({ list }: { list: ShoppingList }) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  function toggle(name: string) {
    setChecked((c) => ({ ...c, [name]: !c[name] }));
  }

  return (
    <div className="space-y-4">
      <ShoppingGroup
        title="Need to buy"
        help="Perishables and fresh ingredients this week's meals require — things you likely don't already have on hand."
        items={list.needToBuy}
        checked={checked}
        onToggle={toggle}
      />
      <ShoppingGroup
        title="Check pantry"
        help="Shelf-stable staples (oils, spices, grains, canned goods) — check what you already have before adding these to your cart."
        items={list.checkPantry}
        checked={checked}
        onToggle={toggle}
      />
    </div>
  );
}
