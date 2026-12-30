import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PlannerGrid } from "@/components/planner-grid";
import { PlannerActions } from "./planner-actions";
import { addWeeks, formatWeekRange } from "@/lib/date";
import { householdToday, householdWeekStart } from "@/lib/date-household";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { mealPlans, mealPlanEntries, recipes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { serializeRecipe } from "@/lib/recipes/serialize";
import type { MealSlot, MealEntryKind } from "@home-cms/shared";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

export default async function PlannerPage(
  props: {
    searchParams: Promise<{ week?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const user = await requireUser();
  const weekStart = searchParams.week ?? (await householdWeekStart());

  let plan = await db.query.mealPlans.findFirst({ where: eq(mealPlans.weekStart, weekStart) });
  if (!plan) {
    const newPlanId = randomUUID();
    await db.insert(mealPlans).values({ id: newPlanId, weekStart, createdBy: user.id, notes: null });
    plan = await db.query.mealPlans.findFirst({ where: eq(mealPlans.id, newPlanId) });
  }

  const rawEntries = await db
    .select()
    .from(mealPlanEntries)
    .where(eq(mealPlanEntries.planId, plan!.id));

  const entries = await Promise.all(
    rawEntries.map(async (entry) => {
      const recipe = entry.recipeId
        ? await db.query.recipes.findFirst({ where: eq(recipes.id, entry.recipeId) })
        : undefined;
      let leftoverSourceRecipeName: string | null = null;
      if (entry.entryKind === "leftovers" && entry.leftoverSourceEntryId) {
        const source = await db.query.mealPlanEntries.findFirst({
          where: eq(mealPlanEntries.id, entry.leftoverSourceEntryId),
        });
        if (source?.recipeId) {
          const sourceRecipe = await db.query.recipes.findFirst({ where: eq(recipes.id, source.recipeId) });
          leftoverSourceRecipeName = sourceRecipe?.name ?? null;
        }
      }
      return {
        ...entry,
        mealSlot: entry.mealSlot as MealSlot,
        entryKind: entry.entryKind as MealEntryKind,
        recipe: recipe ? await serializeRecipe(recipe) : undefined,
        leftoverSourceRecipeName,
      };
    }),
  );

  return (
    <PageBody>
      <PageHeader
        title={formatWeekRange(weekStart)}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <Link
                href={`/planner?week=${addWeeks(weekStart, -1)}`}
                className="flex h-12 w-12 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-5 w-5" />
              </Link>
              <Link
                href={`/planner?week=${addWeeks(weekStart, 1)}`}
                className="flex h-12 w-12 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Next week"
              >
                <ChevronRight className="h-5 w-5" />
              </Link>
            </div>
            <PlannerActions planId={plan!.id} weekStart={weekStart} entries={entries} />
          </div>
        }
      />

      <PlannerGrid planId={plan!.id} weekStart={weekStart} today={await householdToday()} entries={entries} />
    </PageBody>
  );
}
