"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Curated, not exhaustive — covers the categories this app's icon fields
// actually need (family members, chores, rewards). The free-text fallback
// below means picking from this grid is never the only option.
const ICON_GROUPS: Array<{ label: string; icons: string[] }> = [
  { label: "People", icons: ["🙂", "😀", "😎", "🤓", "👶", "🧒", "👦", "👧", "🧑", "👨", "👩", "👴", "👵"] },
  {
    label: "Chores",
    icons: ["🧹", "🧺", "🧽", "🧼", "🗑️", "🛏️", "🍽️", "🧻", "🚿", "🐶", "🪴", "📚", "🧦"],
  },
  { label: "Food", icons: ["🍎", "🥕", "🍕", "🥗", "🧁", "🍳", "🥪", "🍜"] },
  { label: "Activities", icons: ["⚽", "🎨", "🎮", "🎵", "🚲", "📖", "🏊", "🎬"] },
  { label: "Rewards", icons: ["🎁", "⭐", "🏆", "🍦", "🎟️", "💵", "🎉", "🍿"] },
];

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function IconPicker({
  value,
  onChange,
  placeholder = "🙂",
  disabled = false,
}: {
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className={cn(
          "flex h-9 min-h-(--touch-target) w-20 items-center justify-center rounded-md border border-input bg-background text-lg transition-colors hover:bg-secondary disabled:pointer-events-none disabled:opacity-50",
          FOCUS,
        )}
        aria-label="Choose an icon"
        aria-expanded={open}
      >
        {value || <span className="text-sm text-muted-foreground">{placeholder}</span>}
      </button>
      {open && !disabled && (
        <div className="mt-2 w-64 pointer-coarse:w-80 space-y-2 rounded-md border border-input bg-card p-3 shadow-sm">
          {ICON_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1 text-xs text-muted-foreground">{group.label}</p>
              <div className="flex flex-wrap gap-1">
                {group.icons.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    aria-label={icon}
                    aria-pressed={value === icon}
                    onClick={() => {
                      onChange(icon);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex h-8 w-8 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded text-lg transition-colors hover:bg-secondary",
                      FOCUS,
                      value === icon && "bg-primary-light",
                    )}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Custom</p>
            <Input
              placeholder="Type or paste any emoji"
              value={value ?? ""}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
