"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { MEMBER_COLORS, MEMBER_COLOR_NAMES } from "@home-cms/shared";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// A fixed palette instead of a raw colour graph: easier to pick a legible, consistent colour at a
// glance, especially for kids. MEMBER_COLORS is tuned to sit beside the leaf-green brand and keep
// >= 4.5:1 contrast with white text on top.
const PRESET_COLORS: readonly string[] = MEMBER_COLORS;

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function SwatchGrid({
  value,
  onChange,
  disabled,
  onPicked,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  onPicked?: () => void;
}) {
  const normalizedValue = value.toLowerCase();
  const isCustom = !PRESET_COLORS.some((c) => c.toLowerCase() === normalizedValue);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-6 gap-2" role="group" aria-label="Member colors">
        {PRESET_COLORS.map((color, i) => {
          const selected = normalizedValue === color.toLowerCase();
          const name = MEMBER_COLOR_NAMES[i] ?? color;
          return (
            <button
              key={color}
              type="button"
              disabled={disabled}
              onClick={() => {
                onChange(color);
                onPicked?.();
              }}
              className={cn(
                "flex h-9 w-9 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-full text-white transition-[transform,opacity] hover:opacity-90 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                FOCUS,
                selected && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
              )}
              style={{ backgroundColor: color }}
              aria-label={name}
              aria-pressed={selected}
              title={name}
            >
              {selected && <Check className="h-4 w-4" aria-hidden />}
            </button>
          );
        })}
      </div>

      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border",
            isCustom && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
          )}
          style={{ backgroundColor: isCustom ? value : "transparent" }}
          aria-hidden
        />
        <span>{isCustom ? `Custom (${value})` : "Custom"}</span>
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : PRESET_COLORS[0]}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="ml-auto h-7 min-h-(--touch-target) w-12 cursor-pointer rounded-sm border border-input bg-background p-0.5 disabled:pointer-events-none disabled:opacity-50"
          aria-label="Custom color"
        />
      </label>
    </div>
  );
}

export function ColorPicker({
  value,
  onChange,
  disabled = false,
  inline = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (inline) {
    return <SwatchGrid value={value} onChange={onChange} disabled={disabled} />;
  }

  return (
    <Popover open={open && !disabled} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-9 min-h-(--touch-target) w-14 items-center justify-center rounded-md border border-input transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50",
            FOCUS,
          )}
          style={{ backgroundColor: value }}
          aria-label="Choose a color"
        />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3 pointer-coarse:w-80">
        <SwatchGrid value={value} onChange={onChange} disabled={disabled} onPicked={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}
