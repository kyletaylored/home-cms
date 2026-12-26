import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { UpdateRecipeSchema } from "@home-cms/shared";
import { requireAuth, requireAuthOrDevice } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import {
  recipes,
  recipeComponents,
  ingredients,
  ingredientCatalog,
  mealRatings,
} from "@/lib/db/schema";
import { serializeRecipe, getAvgRating } from "@/lib/recipes/serialize";
import { getAvoidanceFlags } from "@/lib/recipes/filter-by-preferences";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const recipe = await db.query.recipes.findFirst({
    where: eq(recipes.id, params.id),
  });
  if (!recipe) return err(ErrorCodes.NOT_FOUND, "Recipe not found", 404);

  const [components, recipeIngredients, ratings, avgRating, avoidanceFlags] =
    await Promise.all([
      db
        .select()
        .from(recipeComponents)
        .where(eq(recipeComponents.recipeId, recipe.id)),
      db
        .select({
          id: ingredients.id,
          recipeId: ingredients.recipeId,
          catalogId: ingredients.catalogId,
          componentId: ingredients.componentId,
          quantity: ingredients.quantity,
          optional: ingredients.optional,
          name: ingredientCatalog.name,
          nameNormalized: ingredientCatalog.nameNormalized,
          category: ingredientCatalog.category,
        })
        .from(ingredients)
        .innerJoin(ingredientCatalog, eq(ingredients.catalogId, ingredientCatalog.id))
        .where(eq(ingredients.recipeId, recipe.id)),
      db.select().from(mealRatings).where(eq(mealRatings.recipeId, recipe.id)),
      getAvgRating(recipe.id),
      getAvoidanceFlags(recipe.id),
    ]);

  const base = await serializeRecipe(recipe, { withComputed: false });

  return ok({
    ...base,
    avgRating,
    avoidanceFlags,
    components,
    ingredients: recipeIngredients,
    ratings,
  });
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.recipes.findFirst({
    where: eq(recipes.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Recipe not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateRecipeSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.foodGroups) updates.foodGroups = JSON.stringify(parsed.data.foodGroups);
  if (parsed.data.tags) updates.tags = JSON.stringify(parsed.data.tags);
  updates.updatedAt = new Date().toISOString();

  await db.update(recipes).set(updates).where(eq(recipes.id, params.id));

  const updated = await db.query.recipes.findFirst({
    where: eq(recipes.id, params.id),
  });
  return ok(await serializeRecipe(updated!));
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.recipes.findFirst({
    where: eq(recipes.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Recipe not found", 404);

  await db.delete(recipes).where(eq(recipes.id, params.id));
  return ok({});
}
