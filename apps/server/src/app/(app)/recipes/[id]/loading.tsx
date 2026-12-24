import { PageBody } from "@/components/page-body";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageBody width="reading" className="space-y-4" aria-busy="true">
      <Skeleton className="h-10 w-56" />
      <span className="sr-only">Loading</span>
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
    </PageBody>
  );
}
