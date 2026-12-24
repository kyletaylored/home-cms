"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
} from "@/components/ui/command";

export interface ComboboxOption {
  value: string;
  label: string;
  /** Small secondary text after the label, such as a category. */
  hint?: string;
}

export interface ComboboxProps {
  options: ComboboxOption[];
  /** Selected option value, or null for none. */
  value: string | null;
  onValueChange: (value: string | null) => void;
  /** Shown on the trigger while nothing is selected. */
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /** Shows a searching row instead of the empty state. */
  loading?: boolean;
  /**
   * Set when the options come from a server search. Turns off the built-in filtering (the caller already
   * filtered) and reports each keystroke; debounce in the caller.
   */
  onSearchChange?: (term: string) => void;
  disabled?: boolean;
  id?: string;
  /** Wire up Field's aria props by spreading its control props here. */
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-required"?: boolean;
  className?: string;
}

/**
 * Pick one option from a list too long for a Select, by typing to filter. The trigger is a button with
 * role="combobox" (aria-haspopup="dialog", aria-controls the popover: cmdk owns the list id, so the dialog is the
 * stable target); the popover holds a cmdk listbox (arrow keys, Enter, Esc, Home/End). Picking the
 * selected option again clears it.
 */
function Combobox({
  options,
  value,
  onValueChange,
  placeholder = "Select",
  searchPlaceholder = "Search",
  emptyText = "No matches",
  loading = false,
  onSearchChange,
  disabled,
  id,
  className,
  ...aria
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const popoverId = React.useId();
  const selected = options.find((o) => o.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          aria-haspopup="dialog"
          disabled={disabled}
          {...aria}
          className={cn(
            "flex h-9 min-h-(--touch-target) w-full items-center justify-between gap-2 rounded-md border border-input bg-secondary px-3 py-2 text-left text-sm pointer-coarse:text-base kiosk:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected ? selected.label : placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent id={popoverId} align="start" className="w-(--radix-popover-trigger-width) min-w-56 p-0">
        <Command shouldFilter={!onSearchChange}>
          <CommandInput placeholder={searchPlaceholder} aria-label={searchPlaceholder} onValueChange={onSearchChange} />
          <CommandList aria-busy={loading || undefined}>
            {loading && (
              <CommandLoading>
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Searching
                </span>
              </CommandLoading>
            )}
            {!loading && <CommandEmpty>{emptyText}</CommandEmpty>}
            {!loading && (
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    // The unique value keeps equal labels apart; cmdk also filters on keywords, so
                    // typing a label or hint still matches.
                    value={option.value}
                    keywords={[option.label, ...(option.hint ? [option.hint] : [])]}
                    onSelect={() => {
                      onValueChange(option.value === value ? null : option.value);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("h-4 w-4 shrink-0", option.value === value ? "opacity-100" : "opacity-0")} aria-hidden />
                    <span className="truncate">{option.label}</span>
                    {option.hint && <span className="ml-auto text-xs text-muted-foreground">{option.hint}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export { Combobox };
