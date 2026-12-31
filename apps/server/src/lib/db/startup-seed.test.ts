import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, memberAvoidances, ingredientCatalog, ingredientGroupMemberships, ingredientGroups, recipes, settings } from "@/lib/db/schema";
import { seedCatalog } from "./seed-catalog";
import { seedSettings } from "./seed-recipes";
import { seedDemoMembers } from "./seed-demo-members";

describe("startup seeding on a fresh database", () => {
  it("seeds reference data but leaves the household and its recipes empty", async () => {
    await db.delete(familyMembers);
    await seedCatalog();
    await seedSettings();

    expect(await db.select().from(familyMembers)).toHaveLength(0);
    expect((await db.select().from(ingredientCatalog)).length).toBeGreaterThan(0);
    expect((await db.select().from(settings)).length).toBeGreaterThan(0);
    expect(await db.select().from(recipes)).toHaveLength(0); // they come from packs
  });

  it("adds built-in ingredients that an older home doesn't have yet, with their groups", async () => {
    await seedCatalog();
    const before = await db.select().from(ingredientCatalog);
    await db.delete(ingredientCatalog).where(eq(ingredientCatalog.nameNormalized, "pork shoulder"));
    await seedCatalog();
    expect(await db.select().from(ingredientCatalog)).toHaveLength(before.length);
    const linked = await db
      .select({ slug: ingredientGroups.slug })
      .from(ingredientGroupMemberships)
      .innerJoin(ingredientGroups, eq(ingredientGroups.id, ingredientGroupMemberships.groupId))
      .innerJoin(ingredientCatalog, eq(ingredientCatalog.id, ingredientGroupMemberships.catalogId))
      .where(eq(ingredientCatalog.nameNormalized, "pork shoulder"));
    expect(linked).toEqual([{ slug: "pork" }]);
  });

  it("the demo seed still creates Parent / Kid 1 / Kid 2 with avoidances", async () => {
    await db.delete(familyMembers);
    await seedDemoMembers();

    const members = await db.select().from(familyMembers);
    expect(members.map((m) => m.name).sort()).toEqual(["Kid 1", "Kid 2", "Parent"]);
    expect((await db.select().from(memberAvoidances)).length).toBe(5);
  });
});
