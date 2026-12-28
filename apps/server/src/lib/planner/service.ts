import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { CreateEntrySchema } from "@home-cms/shared";
import { invalidError, notFoundError } from "@/lib/api/errors";
import { parseInput } from "@/lib/api/parse";
import { deleteMaterializedCalendarEvents } from "@/lib/calendar/materialize";
import { deleteCalendarEvent } from "@/lib/calendar/sync";
import { db } from "@/lib/db/client";
import { mealPlans, mealPlanEntries, recipes, type MealPlan } from "@/lib/db/schema";
import { serializeRecipe } from "@/lib/recipes/serialize";

function requireMonday(weekStart: string) {
  const date = new Date(`${weekStart}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.getUTCDay() !== 1) throw invalidError("week_start must be a Monday");
}

async function withEntries(plan: MealPlan) {
  const entries = await db.select().from(mealPlanEntries).where(eq(mealPlanEntries.planId, plan.id));
  const entriesWithRecipes = await Promise.all(
    entries.map(async (entry) => {
      const recipe = entry.recipeId
        ? await db.query.recipes.findFirst({ where: eq(recipes.id, entry.recipeId) })
        : undefined;
      return { ...entry, recipe: recipe ? await serializeRecipe(recipe) : undefined };
    }),
  );
  return { ...plan, entries: entriesWithRecipes };
}

/** A week's plan, or null if nobody has opened that week yet. */
export async function findMealPlan(weekStart: string) {
  requireMonday(weekStart);
  const plan = await db.query.mealPlans.findFirst({ where: eq(mealPlans.weekStart, weekStart) });
  return plan ? withEntries(plan) : null;
}

export async function getOrCreateMealPlan(weekStart: string, userId: string) {
  const existing = await findMealPlan(weekStart);
  if (existing) return existing;
  const id = randomUUID();
  await db.insert(mealPlans).values({ id, weekStart, createdBy: userId, notes: null });
  const created = await db.query.mealPlans.findFirst({ where: eq(mealPlans.id, id) });
  return withEntries(created!);
}

export async function addMealPlanEntry(planId: string, input: unknown) {
  const plan = await db.query.mealPlans.findFirst({ where: eq(mealPlans.id, planId) });
  if (!plan) throw notFoundError("Meal plan not found");
  const data = parseInput(CreateEntrySchema, input);

  if (data.entryKind === "recipe") {
    const recipe = await db.query.recipes.findFirst({ where: eq(recipes.id, data.recipeId), columns: { id: true } });
    if (!recipe) throw notFoundError("Recipe not found");
  }
  if (data.entryKind === "leftovers") {
    const source = await db.query.mealPlanEntries.findFirst({
      where: eq(mealPlanEntries.id, data.leftoverSourceEntryId),
      columns: { id: true },
    });
    if (!source) throw notFoundError("The meal these are leftovers of was not found");
  }

  const entry = {
    id: randomUUID(),
    planId,
    dayOfWeek: data.dayOfWeek,
    mealSlot: data.mealSlot,
    entryKind: data.entryKind,
    recipeId: data.entryKind === "recipe" ? data.recipeId : null,
    leftoverSourceEntryId: data.entryKind === "leftovers" ? data.leftoverSourceEntryId : null,
    freeformLabel: data.entryKind === "freeform" ? data.freeformLabel : null,
    complexityOverride: null,
    gcalEventId: null,
  };
  await db.insert(mealPlanEntries).values(entry);
  return entry;
}

export async function deleteMealPlanEntry(entryId: string, userId: string) {
  const existing = await db.query.mealPlanEntries.findFirst({ where: eq(mealPlanEntries.id, entryId) });
  if (!existing) throw notFoundError("Entry not found");
  if (existing.gcalEventId) await deleteCalendarEvent(existing.gcalEventId, userId).catch(() => null);
  await db.delete(mealPlanEntries).where(eq(mealPlanEntries.id, entryId));
  await deleteMaterializedCalendarEvents("meal_plan_entry", entryId);
  return existing;
}
