import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { mealPlans, mealPlanEntries, recipes } from "@/lib/db/schema";
import { serializeRecipe } from "@/lib/recipes/serialize";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

function isMonday(dateStr: string): boolean {
  const date = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  return date.getUTCDay() === 1;
}

export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const url = new URL(request.url);
  const weekStart = url.searchParams.get("week_start");
  if (!weekStart) {
    return err(ErrorCodes.VALIDATION_ERROR, "week_start is required", 400);
  }
  if (!isMonday(weekStart)) {
    return err(ErrorCodes.VALIDATION_ERROR, "week_start must be a Monday", 400);
  }

  let plan = await db.query.mealPlans.findFirst({
    where: eq(mealPlans.weekStart, weekStart),
  });

  if (!plan) {
    if (authResult.kind === "device") {
      return ok({
        id: null,
        weekStart,
        createdBy: null,
        notes: null,
        createdAt: null,
        entries: [],
      });
    }
    const newPlan = {
      id: randomUUID(),
      weekStart,
      createdBy: authResult.user.id,
      notes: null,
    };
    await db.insert(mealPlans).values(newPlan);
    plan = await db.query.mealPlans.findFirst({
      where: eq(mealPlans.id, newPlan.id),
    });
  }

  const entries = await db
    .select()
    .from(mealPlanEntries)
    .where(eq(mealPlanEntries.planId, plan!.id));

  const entriesWithRecipes = await Promise.all(
    entries.map(async (entry) => {
      const recipe = entry.recipeId
        ? await db.query.recipes.findFirst({ where: eq(recipes.id, entry.recipeId) })
        : undefined;
      return {
        ...entry,
        recipe: recipe ? await serializeRecipe(recipe) : undefined,
      };
    }),
  );

  return ok({ ...plan, entries: entriesWithRecipes });
}
