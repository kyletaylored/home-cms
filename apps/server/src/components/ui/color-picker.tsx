"use client";

import { useState } from "react";
import { MEMBER_COLORS } from "@home-cms/shared";
import { cn } from "@/lib/utils";

// A fixed palette instead of a raw colour graph: easier to pick a legible, consistent colour at a
// glance, especially for kids. MEMBER_COLORS is tuned to sit beside the leaf-green brand.
const PRESET_COLORS: readonly string[] = MEMBER_COLORS;

export function ColorPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const isCustom = !PRESET_COLORS.includes(value);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-14 items-center justify-center rounded-md border border-input"
        style={{ backgroundColor: value }}
        aria-label="Choose a color"
        aria-expanded={open}
      />
      {open && (
        <div className="mt-2 w-56 space-y-2 rounded-md border border-input bg-card p-3 shadow-sm">
          <div className="grid grid-cols-5 gap-2">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => {
                  onChange(color);
                  setOpen(false);
                }}
                className={cn(
                  "h-7 w-7 rounded-full border-2",
                  value === color ? "border-foreground" : "border-transparent",
                )}
                style={{ backgroundColor: color }}
                aria-label={color}
              />
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <span
              className={cn("h-7 w-7 shrink-0 rounded-full border-2", isCustom ? "border-foreground" : "border-transparent")}
              style={{ backgroundColor: isCustom ? value : "transparent" }}
              aria-hidden
            />
            Custom
            <input
              type="color"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="h-7 flex-1"
            />
          </label>
        </div>
      )}
    </div>
  );
}
