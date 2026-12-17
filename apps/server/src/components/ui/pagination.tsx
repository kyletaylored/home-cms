import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PageItem = number | "ellipsis-start" | "ellipsis-end";

/** Number of pages for the API's `{ total, limit }` pagination envelope (`page` is 1-based). */
export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(limit, 1)));
}

/** First, last, the current page and `siblings` either side; gaps become an ellipsis. */
export function getPageItems(page: number, pages: number, siblings = 1): PageItem[] {
  const total = siblings * 2 + 5;
  if (pages <= total) return Array.from({ length: pages }, (_, i) => i + 1);
  // Near either end, show a fixed run so the control keeps the same width as you page.
  const run = siblings * 2 + 3;
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  if (page - siblings <= 3) return [...range(1, run), "ellipsis-end", pages];
  if (page + siblings >= pages - 2) return [1, "ellipsis-start", ...range(pages - run + 1, pages)];
  return [1, "ellipsis-start", ...range(page - siblings, page + siblings), "ellipsis-end", pages];
}

export interface PaginationProps {
  /** Current page, 1-based, as the API's `page`. */
  page: number;
  /** Total pages: `pageCount(total, limit)`. */
  pages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/**
 * Previous / next with numbered pages. Below `sm` the numbers collapse to "Page 2 of 9" so it fits a
 * phone; the buttons stay 44px. The current page has `aria-current="page"`.
 */
export function Pagination({ page, pages, onPageChange, className }: PaginationProps) {
  const go = (p: number) => onPageChange(Math.min(Math.max(p, 1), pages));
  const touch = "h-11 min-w-11 px-3 text-sm sm:h-9 sm:min-w-9";
  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-between gap-2 sm:justify-center", className)}>
      <Button variant="outline" className={touch} disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page">
        <ChevronLeft aria-hidden />
        <span className="hidden sm:inline">Previous</span>
      </Button>
      <p className="text-sm tabular-nums text-muted-foreground sm:hidden" aria-live="polite">
        Page {page} of {pages}
      </p>
      <ul className="hidden items-center gap-1 sm:flex">
        {getPageItems(page, pages).map((item) =>
          typeof item === "number" ? (
            <li key={item}>
              <Button
                variant={item === page ? "secondary" : "ghost"}
                className={cn(touch, "tabular-nums", item === page && "border border-input")}
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => go(item)}
              >
                {item}
              </Button>
            </li>
          ) : (
            <li key={item} aria-hidden className="flex h-9 min-w-9 items-center justify-center text-muted-foreground">
              &hellip;
            </li>
          ),
        )}
      </ul>
      <Button variant="outline" className={touch} disabled={page >= pages} onClick={() => go(page + 1)} aria-label="Next page">
        <span className="hidden sm:inline">Next</span>
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
