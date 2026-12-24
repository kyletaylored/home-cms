"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value: string;
  onValueChange: (value: string) => void;
  /** Called on Enter. Searching as you type is the default; use this for searches that need a submit. */
  onSearch?: (value: string) => void;
  /** Accessible name. Required because the field has no visible label. */
  "aria-label": string;
}

/**
 * A text field for filtering or finding things: a search icon, a clear button that hands focus back to
 * the input, and Esc to clear. The clear button only exists while there is text. Inside a Dialog or
 * Popover, Radix handles Esc first and closes the overlay, so Esc clears only outside overlays.
 */
const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ value, onValueChange, onSearch, className, placeholder = "Search", onKeyDown, ...props }, ref) => {
    const inner = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => inner.current as HTMLInputElement);

    function clear() {
      onValueChange("");
      inner.current?.focus();
    }

    return (
      <div className={cn("relative", className)}>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          ref={inner}
          type="search"
          role="searchbox"
          enterKeyHint="search"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented) return;
            if (e.key === "Escape" && value) {
              e.preventDefault();
              e.stopPropagation();
              onValueChange("");
            } else if (e.key === "Enter" && onSearch) {
              e.preventDefault();
              onSearch(value);
            }
          }}
          // Hide the browser's own clear glyph: ours is the one with the design's target size and focus ring.
          className="pl-9 pr-10 pointer-coarse:pr-12 kiosk:pr-16 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          {...props}
        />
        {value && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="absolute right-1 top-1/2 inline-flex h-8 w-8 min-h-(--touch-target) min-w-(--touch-target) pointer-coarse:right-0 kiosk:right-0 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
    );
  },
);
SearchInput.displayName = "SearchInput";

export { SearchInput };
