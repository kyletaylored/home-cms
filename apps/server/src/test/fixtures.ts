import { randomUUID } from "node:crypto";
import { db } from "@/lib/db/client";
import {
  ingredientCatalog,
  recipes,
  ingredients,
  recipeComponents,
  familyMembers,
  memberAvoidances,
  mealPlans,
  mealPlanEntries,
  mealRatings,
  settings,
} from "@/lib/db/schema";

export async function createCatalogItem(name: string, category = "fresh") {
  const id = randomUUID();
  await db.insert(ingredientCatalog).values({
    id,
    name,
    nameNormalized: name.toLowerCase().trim(),
    category,
    isBuiltin: 0,
  });
  return id;
}

export async function createRecipe(overrides: Partial<typeof recipes.$inferInsert> = {}) {
  const id = randomUUID();
  await db.insert(recipes).values({
    id,
    name: overrides.name ?? "Test Recipe",
    description: overrides.description ?? null,
    instructions: overrides.instructions ?? null,
    servings: overrides.servings ?? 4,
    prepMinutes: overrides.prepMinutes ?? 10,
    cookMinutes: overrides.cookMinutes ?? 10,
    complexity: overrides.complexity ?? 2,
    kidFriendly: overrides.kidFriendly ?? 1,
    cuisine: overrides.cuisine ?? "american",
    foodGroups: overrides.foodGroups ?? JSON.stringify(["protein"]),
    tags: overrides.tags ?? JSON.stringify([]),
    source: overrides.source ?? "user",
  });
  return id;
}

export async function addIngredient(
  recipeId: string,
  catalogId: string,
  quantity: string | null,
  componentId: string | null = null,
) {
  const id = randomUUID();
  await db.insert(ingredients).values({
    id,
    recipeId,
    catalogId,
    componentId,
    quantity,
    optional: 0,
  });
  return id;
}

export async function createComponent(recipeId: string, role: string, label: string) {
  const id = randomUUID();
  await db.insert(recipeComponents).values({
    id,
    recipeId,
    role,
    label,
    swappable: 0,
    sortOrder: 0,
  });
  return id;
}

export async function createFamilyMember(name: string, isKid = 0) {
  const id = randomUUID();
  await db.insert(familyMembers).values({ id, name, isKid, avatarColor: "#000000" });
  return id;
}

export async function addAvoidance(
  memberId: string,
  avoidanceValue: string,
  severity: "dislike" | "avoid" = "avoid",
  links?: { catalogId?: string | null; groupId?: string | null },
) {
  const id = randomUUID();
  await db.insert(memberAvoidances).values({
    id,
    memberId,
    avoidanceValue,
    severity,
    catalogId: links?.catalogId ?? null,
    groupId: links?.groupId ?? null,
  });
  return id;
}

export async function createPlan(weekStart: string) {
  const id = randomUUID();
  await db.insert(mealPlans).values({ id, weekStart, createdBy: null, notes: null });
  return id;
}

export async function addEntry(
  planId: string,
  recipeId: string,
  dayOfWeek: number,
  mealSlot = "dinner",
) {
  const id = randomUUID();
  await db.insert(mealPlanEntries).values({
    id,
    planId,
    recipeId,
    dayOfWeek,
    mealSlot,
    complexityOverride: null,
    gcalEventId: null,
  });
  return id;
}

export async function addRating(recipeId: string, rating: number, cookedOn: string) {
  const id = randomUUID();
  await db.insert(mealRatings).values({
    id,
    recipeId,
    rating,
    ratedBy: "family",
    notes: null,
    cookedOn,
  });
  return id;
}

export async function setSettingRaw(key: string, value: string) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({
    target: settings.key,
    set: { value },
  });
}
