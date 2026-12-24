import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { aggregateShoppingList } from "@/lib/shopping/aggregate";
import { addWeeks, formatWeekRange } from "@/lib/date";
import { householdWeekStart } from "@/lib/date-household";
import { ShoppingListView } from "./shopping-list-view";
import { PageBody } from "@/components/page-body";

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
      <div className="flex items-center gap-3">
        <Link
          href={`/shopping?week=${addWeeks(weekStart, -1)}`}
          className="flex h-11 w-11 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-border transition-colors hover:bg-secondary"
          aria-label="Previous week"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{formatWeekRange(weekStart)}</h1>
        <Link
          href={`/shopping?week=${addWeeks(weekStart, 1)}`}
          className="flex h-11 w-11 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-border transition-colors hover:bg-secondary"
          aria-label="Next week"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <ShoppingListView key={list.weekStart} list={list} />
    </PageBody>
  );
}
