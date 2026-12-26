import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { and, eq, gte, lte, like, sql } from "drizzle-orm";
import { z } from "zod";
import { CreateRecipeSchema } from "@home-cms/shared";
import { requireAuth, requireAuthOrDevice } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { recipes, recipeComponents, ingredients, familyMembers } from "@/lib/db/schema";
import { serializeRecipe } from "@/lib/recipes/serialize";
import { ok, err, paginated } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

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

export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const url = new URL(request.url);
  const search = url.searchParams.get("search");
  const cuisine = url.searchParams.get("cuisine");
  const complexityMin = url.searchParams.get("complexity_min");
  const complexityMax = url.searchParams.get("complexity_max");
  const kidFriendly = url.searchParams.get("kid_friendly");
  const foodGroup = url.searchParams.get("food_group");
  const page = Math.max(parseInt(url.searchParams.get("page") ?? "1"), 1);
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "20"), 100);
  const offset = (page - 1) * limit;

  const conditions = [];
  if (search) conditions.push(like(recipes.name, `%${search}%`));
  if (cuisine) conditions.push(eq(recipes.cuisine, cuisine));
  if (complexityMin) conditions.push(gte(recipes.complexity, parseInt(complexityMin)));
  if (complexityMax) conditions.push(lte(recipes.complexity, parseInt(complexityMax)));
  if (kidFriendly) conditions.push(eq(recipes.kidFriendly, parseInt(kidFriendly)));
  if (foodGroup) conditions.push(like(recipes.foodGroups, `%"${foodGroup}"%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db.select().from(recipes).where(whereClause).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(recipes).where(whereClause),
  ]);

  const items = await Promise.all(rows.map((recipe) => serializeRecipe(recipe)));
  const total = totalRows[0]?.count ?? 0;

  return paginated(items, total, page, limit);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = CreateRecipeBodySchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const { components, ingredients: ingredientInputs, ...recipeFields } = parsed.data;
  const recipeId = randomUUID();

  const creatorMember = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, user.id),
  });

  await db.insert(recipes).values({
    id: recipeId,
    name: recipeFields.name,
    description: recipeFields.description,
    instructions: recipeFields.instructions,
    servings: recipeFields.servings,
    prepMinutes: recipeFields.prepMinutes,
    cookMinutes: recipeFields.cookMinutes,
    complexity: recipeFields.complexity,
    kidFriendly: recipeFields.kidFriendly,
    cuisine: recipeFields.cuisine,
    foodGroups: JSON.stringify(recipeFields.foodGroups),
    tags: JSON.stringify(recipeFields.tags),
    source: recipeFields.source,
    imageUrl: recipeFields.imageUrl ?? null,
    createdByMemberId: creatorMember?.id ?? null,
  });

  const componentIds: string[] = [];
  for (const component of components) {
    const componentId = randomUUID();
    componentIds.push(componentId);
    await db.insert(recipeComponents).values({
      id: componentId,
      recipeId,
      role: component.role,
      label: component.label,
      swappable: component.swappable ? 1 : 0,
      sortOrder: component.sortOrder ?? 0,
    });
  }

  for (const ingredient of ingredientInputs) {
    const componentId =
      ingredient.componentIndex !== null && ingredient.componentIndex !== undefined
        ? (componentIds[ingredient.componentIndex] ?? null)
        : null;
    await db.insert(ingredients).values({
      id: randomUUID(),
      recipeId,
      catalogId: ingredient.catalogId,
      componentId,
      quantity: ingredient.quantity ?? null,
      optional: ingredient.optional ? 1 : 0,
    });
  }

  const created = await db.query.recipes.findFirst({ where: eq(recipes.id, recipeId) });
  return ok(await serializeRecipe(created!), 201);
}
