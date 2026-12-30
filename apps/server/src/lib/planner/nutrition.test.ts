import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { db } = await import("@/lib/db/client");
const { mealPlanEntries, mealPlans, recipes, SETTING_KEYS } = await import("@/lib/db/schema");
const { setSetting } = await import("@/lib/db/settings");
const { factoryResetFull } = await import("@/lib/db/factory-reset");
const { householdWeekStart } = await import("@/lib/date-household");
const { addWeeks } = await import("@/lib/date");
const { getWeekNutrition } = await import("./nutrition");
const { NutritionWidget } = await import("@/components/dashboard/widgets/nutrition-widget");

async function plan(weekStart: string, foodGroups: string | null) {
  const planId = randomUUID();
  const recipeId = randomUUID();
  await db.insert(mealPlans).values({ id: planId, weekStart });
  await db.insert(recipes).values({ id: recipeId, name: "Soup", foodGroups } as typeof recipes.$inferInsert);
  const meal = { planId, mealSlot: "dinner", entryKind: "recipe", recipeId };
  await db.insert(mealPlanEntries).values([
    { ...meal, id: randomUUID(), dayOfWeek: 0 },
    { ...meal, id: randomUUID(), dayOfWeek: 1 },
    { ...meal, id: randomUUID(), dayOfWeek: 2, recipeId: null, entryKind: "freeform", freeformLabel: "Eat out" },
  ] as (typeof mealPlanEntries.$inferInsert)[]);
}

describe("getWeekNutrition", () => {
  beforeEach(async () => {
    await factoryResetFull();
    await setSetting(SETTING_KEYS.NUTRITION_GOALS, JSON.stringify({ vegetable_per_week: 5, protein_per_week: 1, grain_per_week: 0 }));
  });

  it("counts this week's planned recipes against each goal", async () => {
    const week = await householdWeekStart();
    await plan(week, '["vegetable","protein"]');
    await plan(addWeeks(week, 1), '["vegetable"]');
    const groups = await getWeekNutrition();
    expect(new Map(groups.map(({ group, planned, goal }) => [group, [planned, goal]]))).toEqual(
      new Map([
        ["vegetable", [2, 5]],
        ["protein", [2, 1]],
      ]),
    );
    expect(renderToStaticMarkup(createElement(NutritionWidget, { groups }))).toContain("2 of 5");
  });

  it("copes with no plan, no food groups and unreadable goals", async () => {
    expect((await getWeekNutrition()).map(({ planned }) => planned)).toEqual([0, 0]);
    await plan(await householdWeekStart(), null);
    expect((await getWeekNutrition()).map(({ planned }) => planned)).toEqual([0, 0]);
    await setSetting(SETTING_KEYS.NUTRITION_GOALS, "{");
    expect(await getWeekNutrition()).toEqual([]);
  });
});
