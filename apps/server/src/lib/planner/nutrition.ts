import { eq } from "drizzle-orm";
import { FOOD_GROUPS, type FoodGroup } from "@home-cms/shared";
import { householdWeekStart } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { mealPlanEntries, mealPlans, recipes, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";

export interface FoodGroupProgress {
  group: FoodGroup;
  planned: number;
  goal: number;
}

function parse(json: string | null | undefined): unknown {
  try {
    return JSON.parse(json ?? "null");
  } catch {
    return null;
  }
}

/** How many of this week's planned meals have each food group the household has a goal for. */
export async function getWeekNutrition(): Promise<FoodGroupProgress[]> {
  const goals = (parse(await getSetting(SETTING_KEYS.NUTRITION_GOALS)) ?? {}) as Record<string, unknown>;
  const planned = await db
    .select({ foodGroups: recipes.foodGroups })
    .from(mealPlanEntries)
    .innerJoin(mealPlans, eq(mealPlanEntries.planId, mealPlans.id))
    .innerJoin(recipes, eq(mealPlanEntries.recipeId, recipes.id))
    .where(eq(mealPlans.weekStart, await householdWeekStart()));
  const groups = planned.map((meal) => parse(meal.foodGroups)).filter(Array.isArray);
  return FOOD_GROUPS.flatMap((group) => {
    const goal = Number(goals[`${group}_per_week`]);
    return goal > 0 ? [{ group, goal, planned: groups.filter((names) => names.includes(group)).length }] : [];
  });
}
