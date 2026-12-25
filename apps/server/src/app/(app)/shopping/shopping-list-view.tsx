"use client";

import { useEffect, useRef, useState } from "react";
import type { ShoppingList } from "@home-cms/shared";
import { ShoppingGroup } from "@/components/shopping-group";
import { useToast } from "@/components/ui/use-toast";
import { ShoppingCheckSync, checkedMapFromList } from "./shopping-check-sync";

async function putShoppingCheck(input: {
  weekStart: string;
  catalogId: string;
  checked: boolean;
}): Promise<boolean> {
  const res = await fetch("/api/shopping-list/checks", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return res.ok;
}

export function ShoppingListView({ list }: { list: ShoppingList }) {
  const { toast } = useToast();
  const [checked, setChecked] = useState<Record<string, boolean>>(() => checkedMapFromList(list));
  const toastRef = useRef(toast);
  const syncRef = useRef<ShoppingCheckSync | null>(null);
  const lastListRef = useRef(list);

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  useEffect(() => {
    const sync = new ShoppingCheckSync({
      list: lastListRef.current,
      sendCheck: putShoppingCheck,
      onStateChange: setChecked,
      onError: () => {
        toastRef.current({
          title: "Couldn't save shopping item",
          description: "Check your connection and try again",
          variant: "destructive",
        });
      },
    });
    syncRef.current = sync;
    return () => {
      sync.dispose();
      syncRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (list === lastListRef.current) return;
    lastListRef.current = list;
    syncRef.current?.syncFromServer(list);
  }, [list]);

  const itemsByName = new Map(
    [...list.needToBuy, ...list.checkPantry].map((item) => [item.name, item]),
  );

  function toggle(name: string) {
    const item = itemsByName.get(name);
    if (!item) return;
    if (!syncRef.current) {
      setChecked((c) => {
        const next = { ...c };
        if (next[name]) delete next[name];
        else next[name] = true;
        return next;
      });
      return;
    }
    syncRef.current.toggle(name, item.catalogId);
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
