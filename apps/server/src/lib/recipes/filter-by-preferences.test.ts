import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  ingredientCatalog,
  ingredientGroups,
  ingredientGroupMemberships,
  memberAvoidances,
} from "@/lib/db/schema";
import { seedCatalog } from "@/lib/db/seed-catalog";
import { getAvoidanceFlags, hasHardAvoidance } from "./filter-by-preferences";
import {
  createCatalogItem,
  createRecipe,
  addIngredient,
  createFamilyMember,
  addAvoidance,
} from "@/test/fixtures";

function uniqueToken(): string {
  return randomUUID().slice(0, 8);
}

async function getGroupId(slug: string): Promise<string> {
  const row = await db.query.ingredientGroups.findFirst({
    where: eq(ingredientGroups.slug, slug),
  });
  if (!row) throw new Error(`Group ${slug} not found`);
  return row.id;
}

async function getCatalogIdByName(nameNormalized: string): Promise<string> {
  const row = await db.query.ingredientCatalog.findFirst({
    where: eq(ingredientCatalog.nameNormalized, nameNormalized),
  });
  if (!row) throw new Error(`Catalog item ${nameNormalized} not found`);
  return row.id;
}

beforeAll(async () => {
  await seedCatalog();
});

describe("getAvoidanceFlags — linked groups and catalog items", () => {
  it("dairy group flags milk and cheddar cheese, and includes matched ingredient names", async () => {
    const dairyId = await getGroupId("dairy");
    const milkId = await getCatalogIdByName("milk");
    const cheeseId = await getCatalogIdByName("cheddar cheese");
    const recipe = await createRecipe({ name: "Mac and Cheese" });
    await addIngredient(recipe, milkId, "1 cup");
    await addIngredient(recipe, cheeseId, "2 cups");
    const member = await createFamilyMember("Dairy Kid", 1);
    await addAvoidance(member, "Dairy", "avoid", { groupId: dairyId });

    const flags = await getAvoidanceFlags(recipe);
    const mine = flags.filter((f) => f.memberId === member);
    expect(mine).toHaveLength(1);
    expect(mine[0].avoidanceValue).toBe("Dairy");
    expect(mine[0].groupId).toBe(dairyId);
    expect(mine[0].severity).toBe("avoid");
    expect(mine[0].matchedIngredientName).toContain("milk");
    expect(mine[0].matchedIngredientName).toContain("cheddar cheese");
  });

  it("dairy group does not flag coconut milk", async () => {
    const dairyId = await getGroupId("dairy");
    const coconutMilkId = await getCatalogIdByName("coconut milk");
    const recipe = await createRecipe({ name: "Coconut Curry" });
    await addIngredient(recipe, coconutMilkId, "1 can");
    const member = await createFamilyMember("Dairy Free Parent", 0);
    await addAvoidance(member, "Dairy", "avoid", { groupId: dairyId });

    const flags = await getAvoidanceFlags(recipe);
    expect(flags.filter((f) => f.memberId === member)).toHaveLength(0);
  });

  it("tree nuts group flags walnuts and almonds, and does NOT flag nutmeg or peanuts", async () => {
    const treeNutsId = await getGroupId("tree-nuts");
    const member = await createFamilyMember("Nut Allergy Kid", 1);
    await addAvoidance(member, "Tree nuts", "avoid", { groupId: treeNutsId });

    const nutmegId = await getCatalogIdByName("nutmeg");
    const spiceRecipe = await createRecipe({ name: "Spiced Apple Sauce" });
    await addIngredient(spiceRecipe, nutmegId, "0.5 tsp");
    expect((await getAvoidanceFlags(spiceRecipe)).filter((f) => f.memberId === member)).toHaveLength(0);

    const peanutsId = await getCatalogIdByName("peanuts");
    const peanutRecipe = await createRecipe({ name: "Peanut Noodles" });
    await addIngredient(peanutRecipe, peanutsId, "0.5 cup");
    expect((await getAvoidanceFlags(peanutRecipe)).filter((f) => f.memberId === member)).toHaveLength(0);

    const walnutsId = await getCatalogIdByName("walnuts");
    const walnutRecipe = await createRecipe({ name: "Walnut Bread" });
    await addIngredient(walnutRecipe, walnutsId, "1 cup");
    const walnutFlags = (await getAvoidanceFlags(walnutRecipe)).filter((f) => f.memberId === member);
    expect(walnutFlags).toHaveLength(1);
    expect(walnutFlags[0].avoidanceValue).toBe("Tree nuts");
    expect(walnutFlags[0].matchedIngredientName).toContain("walnuts");
  });

  it("a group avoidance automatically covers a newly added food assigned to that group later", async () => {
    const dairyId = await getGroupId("dairy");
    const member = await createFamilyMember("Group Future Kid", 1);
    await addAvoidance(member, "Dairy", "avoid", { groupId: dairyId });

    const token = uniqueToken();
    const gheeId = await createCatalogItem(`ghee ${token}`, "dairy");
    await db.insert(ingredientGroupMemberships).values({ catalogId: gheeId, groupId: dairyId });

    const recipe = await createRecipe({ name: "Ghee Rice" });
    await addIngredient(recipe, gheeId, "2 tbsp");

    const flags = (await getAvoidanceFlags(recipe)).filter((f) => f.memberId === member);
    expect(flags).toHaveLength(1);
    expect(flags[0].groupId).toBe(dairyId);
    expect(flags[0].matchedIngredientName).toContain(`ghee ${token}`);
  });

  it("exact catalog link flags only that catalog item, not another item containing its name", async () => {
    const token = uniqueToken();
    const plainId = await createCatalogItem(`bean ${token}`, "protein");
    const otherId = await createCatalogItem(`green bean ${token} casserole`, "fresh");
    const member = await createFamilyMember("Catalog Exact Kid", 1);
    await addAvoidance(member, `bean ${token}`, "dislike", { catalogId: plainId });

    const otherRecipe = await createRecipe({ name: "Casserole" });
    await addIngredient(otherRecipe, otherId, "1 cup");
    expect((await getAvoidanceFlags(otherRecipe)).filter((f) => f.memberId === member)).toHaveLength(0);

    const exactRecipe = await createRecipe({ name: "Plain Beans" });
    await addIngredient(exactRecipe, plainId, "1 cup");
    const flags = (await getAvoidanceFlags(exactRecipe)).filter((f) => f.memberId === member);
    expect(flags).toHaveLength(1);
    expect(flags[0].catalogId).toBe(plainId);
    expect(flags[0].severity).toBe("dislike");
  });

  it("does not allow legacy unmatched 'nut' text entry to falsely flag nutmeg", async () => {
    const nutmegId = await getCatalogIdByName("nutmeg");
    const recipe = await createRecipe({ name: "Nutmeg Cake" });
    await addIngredient(recipe, nutmegId, "1 tsp");
    const member = await createFamilyMember("Legacy Nut Kid", 1);
    await db.insert(memberAvoidances).values({
      id: randomUUID(),
      memberId: member,
      catalogId: null,
      groupId: null,
      avoidanceValue: "nut",
      severity: "avoid",
    });

    const flags = (await getAvoidanceFlags(recipe)).filter((f) => f.memberId === member);
    expect(flags).toHaveLength(0);
  });

  it("still flags a matching legacy unmatched text entry as unmatched for safety until reviewed", async () => {
    const token = uniqueToken();
    const foodId = await createCatalogItem(`mysteryberry ${token}`, "fresh");
    const recipe = await createRecipe({ name: "Berry Tart" });
    await addIngredient(recipe, foodId, "1 cup");
    const member = await createFamilyMember("Legacy Safe Kid", 1);
    await db.insert(memberAvoidances).values({
      id: randomUUID(),
      memberId: member,
      catalogId: null,
      groupId: null,
      avoidanceValue: `mysteryberry ${token}`,
      severity: "avoid",
    });

    const flags = (await getAvoidanceFlags(recipe)).filter((f) => f.memberId === member);
    expect(flags).toHaveLength(1);
    expect(flags[0].unmatched).toBe(true);
  });
});

describe("hasHardAvoidance", () => {
  it("returns true when a linked avoid-severity group flag exists", async () => {
    const dairyId = await getGroupId("dairy");
    const milkId = await getCatalogIdByName("milk");
    const recipe = await createRecipe({ name: "Cream Soup" });
    await addIngredient(recipe, milkId, "2 cups");
    const member = await createFamilyMember("Hard Avoid Kid", 1);
    await addAvoidance(member, "Dairy", "avoid", { groupId: dairyId });

    expect(await hasHardAvoidance(recipe)).toBe(true);
  });

  it("returns false when only dislike-severity flags exist", async () => {
    const token = uniqueToken();
    const mushroomId = await createCatalogItem(`shiitake mushrooms ${token}`, "fresh");
    const recipe = await createRecipe({ name: "Mushroom Soup" });
    await addIngredient(recipe, mushroomId, "1 cup");
    const member = await createFamilyMember("Parent Dislike", 0);
    await addAvoidance(member, `shiitake mushrooms ${token}`, "dislike", { catalogId: mushroomId });

    expect(await hasHardAvoidance(recipe)).toBe(false);
  });

  it("respects kidOnly filter with linked avoidances", async () => {
    const token = uniqueToken();
    const steakId = await createCatalogItem(`porterhouse steak ${token}`, "protein");
    const recipe = await createRecipe({ name: "Steak Night" });
    await addIngredient(recipe, steakId, "1");
    const adult = await createFamilyMember("Adult Only", 0);
    await addAvoidance(adult, `porterhouse steak ${token}`, "avoid", { catalogId: steakId });

    expect(await hasHardAvoidance(recipe, true)).toBe(false);
    expect(await hasHardAvoidance(recipe, false)).toBe(true);
  });
});
