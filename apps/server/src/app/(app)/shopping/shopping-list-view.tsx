"use client";

import { useRef, useState } from "react";
import type { ShoppingList } from "@home-cms/shared";
import { ShoppingGroup } from "@/components/shopping-group";
import { useToast } from "@/components/ui/use-toast";

function initialChecked(list: ShoppingList): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const item of [...list.needToBuy, ...list.checkPantry]) {
    if (item.checked) map[item.name] = true;
  }
  return map;
}

export function ShoppingListView({ list }: { list: ShoppingList }) {
  const { toast } = useToast();
  const [checked, setChecked] = useState<Record<string, boolean>>(() => initialChecked(list));
  const [seenList, setSeenList] = useState(list);
  const toggleSeq = useRef<Record<string, number>>({});

  if (list !== seenList) {
    setSeenList(list);
    setChecked(initialChecked(list));
  }

  const itemsByName = new Map(
    [...list.needToBuy, ...list.checkPantry].map((item) => [item.name, item]),
  );

  async function toggle(name: string) {
    const item = itemsByName.get(name);
    if (!item?.catalogId) return;

    const prevChecked = Boolean(checked[name]);
    const nextChecked = !prevChecked;
    const seqKey = `${list.weekStart}:${name}`;
    const seq = (toggleSeq.current[seqKey] ?? 0) + 1;
    toggleSeq.current[seqKey] = seq;

    setChecked((c) => ({ ...c, [name]: nextChecked }));

    let res: Response | null = null;
    try {
      res = await fetch("/api/shopping-list/checks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStart: list.weekStart,
          catalogId: item.catalogId,
          checked: nextChecked,
        }),
      });
    } catch {
      res = null;
    }

    if (!res?.ok) {
      if (toggleSeq.current[seqKey] === seq) {
        setChecked((c) => ({ ...c, [name]: prevChecked }));
        toast({
          title: "Couldn't save shopping item",
          description: "Check your connection and try again",
          variant: "destructive",
        });
      }
    }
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
