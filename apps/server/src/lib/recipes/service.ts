import { randomUUID } from "node:crypto";
import { and, eq, gte, inArray, like, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { CreateRecipeSchema } from "@home-cms/shared";
import { invalidError, notFoundError } from "@/lib/api/errors";
import { parseInput } from "@/lib/api/parse";
import { db } from "@/lib/db/client";
import { ingredientCatalog, ingredients, mealRatings, recipeComponents, recipes } from "@/lib/db/schema";
import { getAvoidanceFlags } from "./filter-by-preferences";
import { getAvgRating, serializeRecipe } from "./serialize";

const CreateRecipeBodySchema = CreateRecipeSchema.extend({
  components: z
    .array(
      z.object({
        role: z.string(),
        label: z.string(),
        swappable: z.boolean().optional(),
        sortOrder: z.number().optional(),
      }),
    )
    .default([]),
  ingredients: z
    .array(
      z.object({
        catalogId: z.string(),
        componentIndex: z.number().nullable().optional(),
        quantity: z.string().nullable().optional(),
        optional: z.boolean().optional(),
      }),
    )
    .default([]),
});

export interface RecipeQuery {
  search?: string;
  cuisine?: string;
  complexityMin?: number;
  complexityMax?: number;
  kidFriendly?: number;
  foodGroup?: string;
  page: number;
  limit: number;
}

export async function searchRecipes(query: RecipeQuery) {
  const conditions = [];
  if (query.search) conditions.push(like(recipes.name, `%${query.search}%`));
  if (query.cuisine) conditions.push(eq(recipes.cuisine, query.cuisine));
  if (query.complexityMin !== undefined) conditions.push(gte(recipes.complexity, query.complexityMin));
  if (query.complexityMax !== undefined) conditions.push(lte(recipes.complexity, query.complexityMax));
  if (query.kidFriendly !== undefined) conditions.push(eq(recipes.kidFriendly, query.kidFriendly));
  if (query.foodGroup) conditions.push(like(recipes.foodGroups, `%"${query.foodGroup}"%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db.select().from(recipes).where(whereClause).limit(query.limit).offset((query.page - 1) * query.limit),
    db.select({ count: sql<number>`count(*)` }).from(recipes).where(whereClause),
  ]);

  const items = await Promise.all(rows.map((recipe) => serializeRecipe(recipe)));
  const total = totalRows[0]?.count ?? 0;
  return { items, total };
}

export async function getRecipeDetail(recipeId: string) {
  const recipe = await db.query.recipes.findFirst({
    where: eq(recipes.id, recipeId),
  });
  if (!recipe) throw notFoundError("Recipe not found");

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

  return {
    ...base,
    avgRating,
    avoidanceFlags,
    components,
    ingredients: recipeIngredients,
    ratings,
  };
}

/** Saves a recipe with its components and ingredients, all or nothing. */
export async function createRecipe(input: unknown, memberId: string | null) {
  const { components, ingredients: ingredientInputs, ...fields } = parseInput(CreateRecipeBodySchema, input);

  const catalogIds = [...new Set(ingredientInputs.map((ingredient) => ingredient.catalogId))];
  if (catalogIds.length > 0) {
    const known = await db
      .select({ id: ingredientCatalog.id })
      .from(ingredientCatalog)
      .where(inArray(ingredientCatalog.id, catalogIds));
    if (known.length !== catalogIds.length) throw invalidError("One or more ingredients are not in the catalog");
  }

  const recipeId = randomUUID();
  db.transaction((tx) => {
    tx.insert(recipes)
      .values({
        id: recipeId,
        name: fields.name,
        description: fields.description,
        instructions: fields.instructions,
        servings: fields.servings,
        prepMinutes: fields.prepMinutes,
        cookMinutes: fields.cookMinutes,
        complexity: fields.complexity,
        kidFriendly: fields.kidFriendly,
        cuisine: fields.cuisine,
        foodGroups: JSON.stringify(fields.foodGroups),
        tags: JSON.stringify(fields.tags),
        source: fields.source,
        imageUrl: fields.imageUrl ?? null,
        createdByMemberId: memberId,
      })
      .run();

    const componentIds = components.map((component) => {
      const id = randomUUID();
      tx.insert(recipeComponents)
        .values({
          id,
          recipeId,
          role: component.role,
          label: component.label,
          swappable: component.swappable ? 1 : 0,
          sortOrder: component.sortOrder ?? 0,
        })
        .run();
      return id;
    });

    for (const ingredient of ingredientInputs) {
      tx.insert(ingredients)
        .values({
          id: randomUUID(),
          recipeId,
          catalogId: ingredient.catalogId,
          componentId: componentIds[ingredient.componentIndex ?? -1] ?? null,
          quantity: ingredient.quantity ?? null,
          optional: ingredient.optional ? 1 : 0,
        })
        .run();
    }
  });

  const created = await db.query.recipes.findFirst({ where: eq(recipes.id, recipeId) });
  return serializeRecipe(created!);
}

export async function deleteRecipe(recipeId: string) {
  const recipe = await db.query.recipes.findFirst({ where: eq(recipes.id, recipeId) });
  if (!recipe) throw notFoundError("Recipe not found");
  await db.delete(recipes).where(eq(recipes.id, recipeId));
  return recipe;
}
