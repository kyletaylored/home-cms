"use client";

import { useEffect, useRef, useState } from "react";
import type { CatalogItem } from "@home-cms/shared";
import { Input } from "@/components/ui/input";

export function IngredientAutocomplete({
  onSelect,
  placeholder = "Search ingredients...",
}: {
  onSelect: (item: CatalogItem) => void;
  placeholder?: string;
}) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (term.trim().length < 1) {
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/catalog?search=${encodeURIComponent(term)}`);
        const json = await res.json();
        setResults(json.data ?? []);
        setOpen(true);
      } catch {
        // Offline or the server is down: show "No matches" rather than an unhandled error.
        setResults([]);
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [term]);

  // Derived rather than synced via effect — clearing the box should hide
  // stale results immediately, without waiting on a render->effect->setState
  // round trip.
  const visibleResults = term.trim().length < 1 ? [] : results;

  return (
    <div className="relative">
      <Input
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        onFocus={() => visibleResults.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {open && (
        <div className="absolute z-10 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md">
          {loading && <div className="px-3 py-2 text-sm text-muted-foreground">Searching...</div>}
          {!loading && visibleResults.length === 0 && (
            <div className="px-3 py-2 text-sm text-muted-foreground">No matches</div>
          )}
          {visibleResults.map((item) => (
            <button
              key={item.id}
              type="button"
              className="block min-h-(--touch-target) w-full px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSelect(item);
                setTerm("");
                setResults([]);
                setOpen(false);
              }}
            >
              {item.name} <span className="text-xs text-muted-foreground">({item.category})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
