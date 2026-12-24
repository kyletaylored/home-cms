import { PageBody } from "@/components/page-body";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageBody width="form" className="space-y-4" aria-busy="true">
      <Skeleton className="h-10 w-56" />
      <span className="sr-only">Loading</span>
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-10 w-32" />
    </PageBody>
  );
}
