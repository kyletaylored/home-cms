import { eq, and } from "drizzle-orm";
import {
  NEED_TO_BUY_CATEGORIES,
  CHECK_PANTRY_CATEGORIES,
  type ShoppingList,
  type ShoppingItem,
} from "@home-cms/shared";
import { db } from "@/lib/db/client";
import {
  mealPlans,
  mealPlanEntries,
  ingredients,
  ingredientCatalog,
  recipes,
  shoppingListChecks,
} from "@/lib/db/schema";

interface AggregatedItem {
  catalogId: string;
  name: string;
  nameNormalized: string;
  category: string;
  quantities: string[];
  sourceRecipes: string[];
}

const QUANTITY_PATTERN = /^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/;

function summarizeQuantities(quantities: string[]): { quantity: string; ambiguous: boolean } {
  const parsed = quantities.map((q) => {
    const match = QUANTITY_PATTERN.exec(q.trim());
    return match ? { amount: Number(match[1]), unit: match[2].toLowerCase() } : null;
  });

  const allParsed = parsed.every((p) => p !== null);
  const firstUnit = allParsed ? parsed[0]!.unit : "";
  const sameUnit =
    allParsed && firstUnit !== "" && parsed.every((p) => p!.unit === firstUnit);

  if (sameUnit) {
    const sum = parsed.reduce((total, p) => total + p!.amount, 0);
    return { quantity: `${sum} ${firstUnit}`, ambiguous: false };
  }

  return { quantity: quantities.join(" + "), ambiguous: true };
}

export async function aggregateShoppingList(weekStart: string): Promise<ShoppingList> {
  const plan = await db.query.mealPlans.findFirst({
    where: eq(mealPlans.weekStart, weekStart),
  });

  const itemsMap = new Map<string, AggregatedItem>();

  if (plan) {
    const entries = await db
      .select()
      .from(mealPlanEntries)
      .where(
        and(eq(mealPlanEntries.planId, plan.id), eq(mealPlanEntries.mealSlot, "dinner")),
      );

    for (const entry of entries) {
      // Leftovers/freeform entries have no recipe, so nothing to add to the
      // shopping list — the meal either reuses ingredients already bought
      // for an earlier entry, or isn't cooked at home at all.
      if (!entry.recipeId) continue;
      const recipe = await db.query.recipes.findFirst({
        where: eq(recipes.id, entry.recipeId),
      });
      const recipeIngredients = await db
        .select({
          catalogId: ingredientCatalog.id,
          name: ingredientCatalog.name,
          nameNormalized: ingredientCatalog.nameNormalized,
          category: ingredientCatalog.category,
          quantity: ingredients.quantity,
        })
        .from(ingredients)
        .innerJoin(ingredientCatalog, eq(ingredients.catalogId, ingredientCatalog.id))
        .where(eq(ingredients.recipeId, entry.recipeId));

      for (const ingredient of recipeIngredients) {
        const key = ingredient.nameNormalized;
        const quantity = ingredient.quantity ?? "";
        const recipeName = recipe?.name ?? "";

        const existing = itemsMap.get(key);
        if (existing) {
          existing.quantities.push(quantity);
          if (!existing.sourceRecipes.includes(recipeName)) {
            existing.sourceRecipes.push(recipeName);
          }
        } else {
          itemsMap.set(key, {
            catalogId: ingredient.catalogId,
            name: ingredient.name,
            nameNormalized: ingredient.nameNormalized,
            category: ingredient.category,
            quantities: [quantity],
            sourceRecipes: recipeName ? [recipeName] : [],
          });
        }
      }
    }
  }

  const checkRows =
    itemsMap.size > 0
      ? await db
          .select({
            catalogId: shoppingListChecks.catalogId,
            checkedAt: shoppingListChecks.checkedAt,
            checkedByMemberId: shoppingListChecks.checkedByMemberId,
          })
          .from(shoppingListChecks)
          .where(eq(shoppingListChecks.weekStart, weekStart))
      : [];
  const checksByCatalogId = new Map(checkRows.map((row) => [row.catalogId, row]));

  const needToBuy: ShoppingItem[] = [];
  const checkPantry: ShoppingItem[] = [];

  for (const item of itemsMap.values()) {
    const { quantity, ambiguous } = summarizeQuantities(item.quantities);
    const check = checksByCatalogId.get(item.catalogId);
    const shoppingItem: ShoppingItem = {
      catalogId: item.catalogId,
      name: item.name,
      quantity,
      category: item.category,
      ambiguous,
      sourceRecipes: item.sourceRecipes,
      checked: check !== undefined,
      checkedAt: check?.checkedAt ?? null,
      checkedByMemberId: check?.checkedByMemberId ?? null,
    };

    if (NEED_TO_BUY_CATEGORIES.includes(item.category as never)) {
      needToBuy.push(shoppingItem);
    } else if (CHECK_PANTRY_CATEGORIES.includes(item.category as never)) {
      checkPantry.push(shoppingItem);
    } else {
      needToBuy.push(shoppingItem);
    }
  }

  needToBuy.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  checkPantry.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  return { weekStart, needToBuy, checkPantry };
}
