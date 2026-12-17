import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";

/**
 * The results area under a search field: a count that echoes the query back, the results, a "no
 * results" state that names the query and offers a way out, and a loading state that keeps the layout.
 * Props in, no data fetching; the caller owns the query and the results.
 */
export function SearchResults({
  query,
  count,
  noun,
  loading = false,
  clearAction,
  children,
}: {
  /** What was searched for. Empty means no search is active, so no count is shown. */
  query: string;
  count: number;
  /** Singular noun for the count, e.g. "recipe". Plural adds an s. */
  noun: string;
  loading?: boolean;
  /** The way out of an empty result, e.g. a link that clears the search. */
  clearAction?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const trimmed = query.trim();

  if (loading) {
    return (
      <div aria-busy="true" className="space-y-3">
        <p role="status" className="text-sm text-muted-foreground">
          Searching{trimmed ? ` for “${trimmed}”` : ""}
        </p>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (count === 0) {
    return (
      <EmptyState
        variant="filtered"
        title={trimmed ? `No ${noun}s match “${trimmed}”` : `No ${noun}s match your filters`}
        description="Check the spelling, or try fewer words."
        action={clearAction}
      />
    );
  }

  return (
    <div className="space-y-3">
      {trimmed && (
        <p role="status" className="text-sm text-muted-foreground">
          {count} {noun}
          {count === 1 ? "" : "s"} for “{trimmed}”
        </p>
      )}
      {children}
    </div>
  );
}
