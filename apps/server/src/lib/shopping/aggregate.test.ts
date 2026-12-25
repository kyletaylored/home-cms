import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { db } from "@/lib/db/client";
import { shoppingListChecks } from "@/lib/db/schema";
import { aggregateShoppingList } from "./aggregate";
import {
  createCatalogItem,
  createRecipe,
  addIngredient,
  createPlan,
  addEntry,
  createFamilyMember,
} from "@/test/fixtures";

describe("aggregateShoppingList", () => {
  it("sums matching units", async () => {
    const weekStart = "2025-02-03";
    const flourId = await createCatalogItem("flour", "grain");
    const recipeA = await createRecipe({ name: "Recipe A" });
    const recipeB = await createRecipe({ name: "Recipe B" });
    await addIngredient(recipeA, flourId, "2 cups");
    await addIngredient(recipeB, flourId, "1 cups");
    const planId = await createPlan(weekStart);
    await addEntry(planId, recipeA, 0);
    await addEntry(planId, recipeB, 1);

    const list = await aggregateShoppingList(weekStart);
    const flour = [...list.needToBuy, ...list.checkPantry].find((i) => i.name === "flour");
    expect(flour).toBeDefined();
    expect(flour!.quantity).toBe("3 cups");
    expect(flour!.ambiguous).toBe(false);
  });

  it("flags mismatched units", async () => {
    const weekStart = "2025-02-10";
    const chickenId = await createCatalogItem("chicken breast", "protein");
    const recipeA = await createRecipe({ name: "Recipe C" });
    const recipeB = await createRecipe({ name: "Recipe D" });
    await addIngredient(recipeA, chickenId, "1 lb");
    await addIngredient(recipeB, chickenId, "2 cups");
    const planId = await createPlan(weekStart);
    await addEntry(planId, recipeA, 0);
    await addEntry(planId, recipeB, 1);

    const list = await aggregateShoppingList(weekStart);
    const chicken = list.needToBuy.find((i) => i.name === "chicken breast");
    expect(chicken).toBeDefined();
    expect(chicken!.ambiguous).toBe(true);
    expect(chicken!.quantity).toBe("1 lb + 2 cups");
  });

  it("never drops an ingredient, even with a blank quantity", async () => {
    const weekStart = "2025-02-17";
    const saltId = await createCatalogItem("salt", "spice");
    const recipe = await createRecipe({ name: "Recipe E" });
    await addIngredient(recipe, saltId, null);
    const planId = await createPlan(weekStart);
    await addEntry(planId, recipe, 0);

    const list = await aggregateShoppingList(weekStart);
    const salt = [...list.needToBuy, ...list.checkPantry].find((i) => i.name === "salt");
    expect(salt).toBeDefined();
  });

  it("splits into correct sections: fresh/protein → needToBuy, staple → checkPantry", async () => {
    const weekStart = "2025-02-24";
    const broccoliId = await createCatalogItem("broccoli", "fresh");
    const riceId = await createCatalogItem("rice", "staple");
    const recipe = await createRecipe({ name: "Recipe F" });
    await addIngredient(recipe, broccoliId, "1 lb");
    await addIngredient(recipe, riceId, "2 cups");
    const planId = await createPlan(weekStart);
    await addEntry(planId, recipe, 0);

    const list = await aggregateShoppingList(weekStart);
    expect(list.needToBuy.some((i) => i.name === "broccoli")).toBe(true);
    expect(list.checkPantry.some((i) => i.name === "rice")).toBe(true);
    expect(list.needToBuy.some((i) => i.name === "rice")).toBe(false);
  });

  it("ignores non-dinner meal slots", async () => {
    const weekStart = "2025-03-03";
    const eggId = await createCatalogItem("eggs", "protein");
    const recipe = await createRecipe({ name: "Breakfast Recipe" });
    await addIngredient(recipe, eggId, "2");
    const planId = await createPlan(weekStart);
    await addEntry(planId, recipe, 0, "breakfast");

    const list = await aggregateShoppingList(weekStart);
    expect(list.needToBuy.some((i) => i.name === "eggs")).toBe(false);
  });

  it("merges persisted shopping checks for the matching week and survives plan edits", async () => {
    const weekA = "2025-03-10";
    const weekB = "2025-03-17";
    const memberId = await createFamilyMember(`Shopper ${randomUUID().slice(0, 8)}`);
    const tomatoId = await createCatalogItem(`tomatoes-${randomUUID().slice(0, 6)}`, "fresh");
    const recipeA = await createRecipe({ name: "Pasta A" });
    const recipeB = await createRecipe({ name: "Pasta B" });
    await addIngredient(recipeA, tomatoId, "2 cups");
    await addIngredient(recipeB, tomatoId, "1 cups");

    const planA = await createPlan(weekA);
    await addEntry(planA, recipeA, 0);
    const planB = await createPlan(weekB);
    await addEntry(planB, recipeA, 0);

    await db.insert(shoppingListChecks).values({
      id: randomUUID(),
      weekStart: weekA,
      catalogId: tomatoId,
      checkedByMemberId: memberId,
      checkedAt: "2025-03-10T12:00:00.000Z",
    });

    // Week A shows ticked with metadata.
    const listA1 = await aggregateShoppingList(weekA);
    const itemA1 = listA1.needToBuy.find((i) => i.catalogId === tomatoId);
    expect(itemA1?.checked).toBe(true);
    expect(itemA1?.checkedAt).toBe("2025-03-10T12:00:00.000Z");
    expect(itemA1?.checkedByMemberId).toBe(memberId);

    // Adding another recipe using the same ingredient keeps the tick intact.
    await addEntry(planA, recipeB, 1);
    const listA2 = await aggregateShoppingList(weekA);
    const itemA2 = listA2.needToBuy.find((i) => i.catalogId === tomatoId);
    expect(itemA2?.quantity).toBe("3 cups");
    expect(itemA2?.checked).toBe(true);

    // Week B is unaffected by Week A's tick.
    const listB = await aggregateShoppingList(weekB);
    const itemB = listB.needToBuy.find((i) => i.catalogId === tomatoId);
    expect(itemB?.checked).toBe(false);
    expect(itemB?.checkedAt).toBeNull();
    expect(itemB?.checkedByMemberId).toBeNull();
  });
});
