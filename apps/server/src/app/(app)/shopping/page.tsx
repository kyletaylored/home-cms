import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { aggregateShoppingList } from "@/lib/shopping/aggregate";
import { addWeeks, formatWeekRange } from "@/lib/date";
import { householdWeekStart } from "@/lib/date-household";
import { ShoppingListView } from "./shopping-list-view";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

export default async function ShoppingPage(
  props: {
    searchParams: Promise<{ week?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  await requireUser();
  const weekStart = searchParams.week ?? (await householdWeekStart());
  const list = await aggregateShoppingList(weekStart);

  return (
    <PageBody width="reading">
      <PageHeader
        title={formatWeekRange(weekStart)}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/shopping?week=${addWeeks(weekStart, -1)}`}
              className="flex h-12 w-12 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Previous week"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <Link
              href={`/shopping?week=${addWeeks(weekStart, 1)}`}
              className="flex h-12 w-12 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Next week"
            >
              <ChevronRight className="h-5 w-5" />
            </Link>
          </div>
        }
      />

      <ShoppingListView key={list.weekStart} list={list} />
    </PageBody>
  );
}
