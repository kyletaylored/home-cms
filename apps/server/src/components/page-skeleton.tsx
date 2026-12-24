import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * The loading state for an app page: a title block and stacked content blocks, sized like the page
 * that replaces it. Used by loading.tsx files. `narrow` matches the single-column pages (settings,
 * profile). Skeletons are decorative, so the region carries aria-busy and a screen-reader label.
 */
export function PageSkeleton({ narrow = false, blocks = 2 }: { narrow?: boolean; blocks?: number }) {
  return (
    <div className={cn(narrow ? "mx-auto max-w-4xl space-y-8" : "space-y-4")} aria-busy="true">
      <span className="sr-only">Loading</span>
      <Skeleton className={cn("h-8", narrow ? "w-32" : "w-48")} />
      {Array.from({ length: blocks }, (_, i) => (
        <Skeleton key={i} className={cn("w-full", narrow ? "h-40" : "h-32")} />
      ))}
    </div>
  );
}
