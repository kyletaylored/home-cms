import { cn } from "@/lib/utils";

/**
 * A quiet placeholder block. Size it to match the content that will replace it so the layout does not
 * jump. The pulse only runs when the user has not asked for reduced motion. Skeletons are decorative:
 * put `aria-busy` on the loading region and give it a text label for screen readers.
 */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)} {...props} />;
}

export { Skeleton };
