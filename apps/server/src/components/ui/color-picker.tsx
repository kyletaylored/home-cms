"use client";

import { useState } from "react";
import { MEMBER_COLORS, MEMBER_COLOR_NAMES } from "@home-cms/shared";
import { cn } from "@/lib/utils";

// A fixed palette instead of a raw colour graph: easier to pick a legible, consistent colour at a
// glance, especially for kids. MEMBER_COLORS is tuned to sit beside the leaf-green brand.
const PRESET_COLORS: readonly string[] = MEMBER_COLORS;

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function ColorPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const isCustom = !PRESET_COLORS.includes(value);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className={cn(
          "flex h-9 min-h-(--touch-target) w-14 items-center justify-center rounded-md border border-input transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50",
          FOCUS,
        )}
        style={{ backgroundColor: value }}
        aria-label="Choose a color"
        aria-expanded={open}
      />
      {open && !disabled && (
        <div className="mt-2 w-56 pointer-coarse:w-72 kiosk:w-88 space-y-2 rounded-md border border-input bg-card p-3 shadow-sm">
          <div className="grid grid-cols-5 gap-2">
            {PRESET_COLORS.map((color, i) => (
              <button
                key={color}
                type="button"
                onClick={() => {
                  onChange(color);
                  setOpen(false);
                }}
                className={cn(
                  "h-7 w-7 min-h-(--touch-target) min-w-(--touch-target) rounded-full border-2 transition-colors hover:border-muted-foreground",
                  FOCUS,
                  value === color ? "border-foreground" : "border-transparent",
                )}
                style={{ backgroundColor: color }}
                aria-label={MEMBER_COLOR_NAMES[i] ?? color}
                aria-pressed={value === color}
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
              className="h-7 min-h-(--touch-target) flex-1"
            />
          </label>
        </div>
      )}
    </div>
  );
}
