"use client";

import { useId, useState } from "react";
import { STARTER_PACKS, type StarterPack, type StarterPackKind } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** Pack id → the names ticked in it. A pack with nothing ticked has no entry. */
export type PackSelection = Record<string, string[]>;

const duration = (minutes: number) => (minutes < 90 ? `${minutes} min` : `${Math.round(minutes / 30) / 2} hr`);

const key = (name: string) => name.trim().toLowerCase();

/** What a pack can still add: everything the household doesn't already have under the same name. */
export function availableItems(pack: StarterPack, existingNames: string[]): string[] {
  const existing = new Set(existingNames.map(key));
  if (pack.kind === "lists") return existing.has(key(pack.label)) ? [] : pack.items.map((item) => item.name);
  return pack.items.map((item) => item.name).filter((name) => !existing.has(key(name)));
}

export function recommendedPacks(): PackSelection {
  return Object.fromEntries(
    STARTER_PACKS.filter((pack) => pack.recommended).map((pack) => [pack.id, pack.items.map((item) => item.name)]),
  );
}

/** The request body for POST /api/starter-packs. */
export function toPackRequest(selection: PackSelection) {
  return { packs: Object.entries(selection).map(([id, items]) => ({ id, items })) };
}

/**
 * Ready-made sets, one row each: tick the row to take the whole pack, or open it to leave single items out.
 * Used by the setup wizard and by `StarterPacksDialog`. See DESIGN.md.
 */
export function StarterPackPicker({
  kind,
  value,
  onChange,
  existingNames = [],
}: {
  kind: StarterPackKind;
  value: PackSelection;
  onChange: (next: PackSelection) => void;
  /** Names the household already has; those show as "Added" and can't be picked again. */
  existingNames?: string[];
}) {
  const baseId = useId();
  const [openId, setOpenId] = useState<string | null>(null);

  function setItems(packId: string, items: string[]) {
    const next = { ...value };
    if (items.length > 0) next[packId] = items;
    else delete next[packId];
    onChange(next);
  }

  return (
    <ul className="space-y-2">
      {STARTER_PACKS.filter((pack) => pack.kind === kind).map((pack) => {
        const available = availableItems(pack, existingNames);
        const picked = value[pack.id] ?? [];
        const added = available.length === 0;
        const open = openId === pack.id;
        const id = `${baseId}-${pack.id}`;
        return (
          <li
            key={pack.id}
            className={cn(
              "rounded-lg border bg-card transition-colors",
              picked.length > 0 ? "border-primary" : "border-border",
              added && "opacity-60",
            )}
          >
            <div className="flex items-center gap-3 p-3">
              <Checkbox
                id={id}
                disabled={added}
                checked={added || (picked.length === 0 ? false : picked.length === available.length || "indeterminate")}
                onCheckedChange={() => setItems(pack.id, picked.length === available.length ? [] : available)}
                aria-describedby={`${id}-contents`}
              />
              <label htmlFor={id} className={cn("flex min-w-0 flex-1 items-center gap-3", !added && "cursor-pointer")}>
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary text-xl"
                  aria-hidden
                >
                  {pack.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{pack.label}</span>
                  <span className="hidden text-sm text-muted-foreground sm:block">{pack.description}</span>
                </span>
              </label>
              {added ? (
                <span className="shrink-0 px-3 text-sm text-muted-foreground">Added</span>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="shrink-0 tabular-nums"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : pack.id)}
                >
                  {open
                    ? "Hide"
                    : picked.length > 0 && picked.length < pack.items.length
                      ? `${picked.length} of ${pack.items.length} items`
                      : `${pack.items.length} items`}
                  <span className="sr-only"> in {pack.label}</span>
                </Button>
              )}
            </div>
            <p id={`${id}-contents`} className="sr-only">
              {pack.items.map((item) => item.name).join(", ")}
            </p>
            {open && !added && (
              <ul className="grid grid-cols-1 gap-x-4 border-t px-3 py-2 sm:grid-cols-2" aria-label={`${pack.label} items`}>
                {pack.items.map((item, index) => {
                  const canPick = available.includes(item.name);
                  const itemId = `${id}-${index}`;
                  return (
                    <li key={item.name} className="flex min-h-(--touch-target) items-center gap-3 py-2">
                      <Checkbox
                        id={itemId}
                        disabled={!canPick}
                        checked={!canPick || picked.includes(item.name)}
                        onCheckedChange={(checked) =>
                          setItems(
                            pack.id,
                            available.filter((name) => (name === item.name ? checked === true : picked.includes(name))),
                          )
                        }
                      />
                      <label htmlFor={itemId} className={cn("min-w-0 flex-1 text-sm", canPick && "cursor-pointer")}>
                        {"icon" in item && <span aria-hidden>{item.icon} </span>}
                        {item.name}
                      </label>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {!canPick
                          ? "Added"
                          : "pointsValue" in item
                            ? `${item.pointsValue} pts`
                            : "cost" in item
                              ? `${item.cost} pts`
                              : "minutes" in item
                                ? duration(item.minutes)
                                : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
