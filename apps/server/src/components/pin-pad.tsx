"use client";

import { useState } from "react";
import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"] as const;

// Shared PIN-entry pattern for reward redemption and cash payouts — a dot
// progress row + a 3x4 numeric grid, matching the mobile app's PinPad.
// Households can set a 4-6 digit PIN (see /api/settings/kids-pin), so this
// never auto-submits at a fixed length — the dialog's own Confirm button
// decides when to submit, and dots just render up to maxLength as a visual
// progress indicator rather than a hard cap on typing.
export function PinPad({
  value,
  onChange,
  maxLength = 6,
}: {
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}) {
  function press(key: (typeof KEYS)[number]) {
    if (key === "back") {
      onChange(value.slice(0, -1));
      return;
    }
    if (key === "clear") {
      onChange("");
      return;
    }
    if (value.length >= maxLength) return;
    onChange(value + key);
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="flex justify-center gap-3"
        role="status"
        aria-label={`${value.length} digit${value.length === 1 ? "" : "s"} entered`}
      >
        {Array.from({ length: maxLength }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-4 w-4 rounded-full",
              i < value.length ? "bg-primary" : "bg-secondary",
            )}
            aria-hidden
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => press(key)}
            aria-label={key === "back" ? "Backspace" : key === "clear" ? "Clear" : `Digit ${key}`}
            className="flex h-14 w-20 items-center justify-center rounded-xl bg-secondary text-lg font-medium text-foreground transition-colors hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {key === "back" ? (
              <Delete className="h-5 w-5" aria-hidden />
            ) : key === "clear" ? (
              <span className="text-xs text-muted-foreground">Clear</span>
            ) : (
              key
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
