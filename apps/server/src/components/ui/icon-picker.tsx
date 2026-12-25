"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type IconOption = { icon: string; label: string };

// Curated, not exhaustive — covers the categories this app's icon fields
// actually need (family members, chores, rewards). The custom fallback below
// means picking from this grid is never the only option.
const ICON_GROUPS: Array<{ label: string; icons: IconOption[] }> = [
  {
    label: "People",
    icons: [
      { icon: "🙂", label: "Smiling face" },
      { icon: "😀", label: "Grinning face" },
      { icon: "😎", label: "Sunglasses" },
      { icon: "🤓", label: "Glasses" },
      { icon: "👶", label: "Baby" },
      { icon: "🧒", label: "Child" },
      { icon: "👦", label: "Boy" },
      { icon: "👧", label: "Girl" },
      { icon: "🧑", label: "Person" },
      { icon: "👨", label: "Man" },
      { icon: "👩", label: "Woman" },
      { icon: "👴", label: "Older man" },
      { icon: "👵", label: "Older woman" },
    ],
  },
  {
    label: "Chores",
    icons: [
      { icon: "🧹", label: "Broom" },
      { icon: "🧺", label: "Laundry basket" },
      { icon: "🧽", label: "Sponge" },
      { icon: "🧼", label: "Soap" },
      { icon: "🗑️", label: "Trash" },
      { icon: "🛏️", label: "Bed" },
      { icon: "🍽️", label: "Dishes" },
      { icon: "🧻", label: "Paper roll" },
      { icon: "🚿", label: "Shower" },
      { icon: "🐶", label: "Dog" },
      { icon: "🪴", label: "Plant" },
      { icon: "📚", label: "Books" },
      { icon: "🧦", label: "Socks" },
    ],
  },
  {
    label: "Food",
    icons: [
      { icon: "🍎", label: "Apple" },
      { icon: "🥕", label: "Carrot" },
      { icon: "🍕", label: "Pizza" },
      { icon: "🥗", label: "Salad" },
      { icon: "🧁", label: "Cupcake" },
      { icon: "🍳", label: "Egg" },
      { icon: "🥪", label: "Sandwich" },
      { icon: "🍜", label: "Noodles" },
    ],
  },
  {
    label: "Activities",
    icons: [
      { icon: "⚽", label: "Soccer" },
      { icon: "🎨", label: "Art" },
      { icon: "🎮", label: "Games" },
      { icon: "🎵", label: "Music" },
      { icon: "🚲", label: "Bike" },
      { icon: "📖", label: "Reading" },
      { icon: "🏊", label: "Swimming" },
      { icon: "🎬", label: "Movies" },
    ],
  },
  {
    label: "Lists",
    icons: [
      { icon: "📝", label: "Notes" },
      { icon: "🛒", label: "Shopping cart" },
      { icon: "🧳", label: "Luggage" },
      { icon: "✅", label: "Checklist" },
      { icon: "💊", label: "Medicine" },
      { icon: "🛠️", label: "Tools" },
      { icon: "🏠", label: "Home" },
      { icon: "🎒", label: "Backpack" },
      { icon: "📦", label: "Boxes" },
      { icon: "✈️", label: "Travel" },
    ],
  },
  {
    label: "Rewards",
    icons: [
      { icon: "🎁", label: "Gift" },
      { icon: "⭐", label: "Star" },
      { icon: "🏆", label: "Trophy" },
      { icon: "🍦", label: "Ice cream" },
      { icon: "🎟️", label: "Ticket" },
      { icon: "💵", label: "Cash" },
      { icon: "🎉", label: "Party" },
      { icon: "🍿", label: "Popcorn" },
    ],
  },
];

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function IconPicker({
  value,
  onChange,
  placeholder = "🙂",
  clearLabel = "Use initials",
  disabled = false,
}: {
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  clearLabel?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filteredGroups = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return ICON_GROUPS;
    return ICON_GROUPS.map((group) => ({
      ...group,
      icons: group.icons.filter(
        (item) =>
          item.label.toLowerCase().includes(trimmed) ||
          group.label.toLowerCase().includes(trimmed) ||
          item.icon.includes(trimmed),
      ),
    })).filter((group) => group.icons.length > 0);
  }, [query]);

  return (
    <Popover
      modal
      open={open && !disabled}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-9 min-h-(--touch-target) min-w-(--touch-target) w-24 items-center justify-between gap-1 rounded-md border border-input bg-background px-2.5 text-lg transition-colors hover:bg-secondary disabled:pointer-events-none disabled:opacity-50",
            FOCUS,
          )}
          aria-label="Choose an icon"
        >
          <span className="flex-1 text-center">
            {value || <span className="text-sm text-muted-foreground">{placeholder}</span>}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="pointer-events-auto w-72 p-3 pointer-coarse:w-80">
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search icons"
              aria-label="Search icons"
              className="pl-8 pr-8"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className={cn(
                  "absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground",
                  FOCUS,
                )}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            )}
          </div>

          <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
            {filteredGroups.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                No matching icons. Paste any emoji below
              </p>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.label}>
                  <p className="mb-1 text-xs text-muted-foreground">{group.label}</p>
                  <div className="grid grid-cols-6 gap-1">
                    {group.icons.map((item) => (
                      <button
                        key={item.icon}
                        type="button"
                        aria-label={item.label}
                        aria-pressed={value === item.icon}
                        title={item.label}
                        onClick={() => {
                          onChange(item.icon);
                          setOpen(false);
                          setQuery("");
                        }}
                        className={cn(
                          "flex h-9 w-9 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md text-lg transition-colors hover:bg-secondary",
                          FOCUS,
                          value === item.icon && "bg-primary-light ring-1 ring-primary",
                        )}
                      >
                        {item.icon}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-border pt-2">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Custom emoji</p>
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "rounded-sm px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground",
                    FOCUS,
                  )}
                >
                  {clearLabel}
                </button>
              )}
            </div>
            <Input
              placeholder="Type or paste any emoji"
              aria-label="Custom emoji"
              value={value ?? ""}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
