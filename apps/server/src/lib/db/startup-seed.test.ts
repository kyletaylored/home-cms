import { describe, it, expect } from "vitest";
import { db } from "@/lib/db/client";
import { familyMembers, memberAvoidances, ingredientCatalog, recipes } from "@/lib/db/schema";
import { seedCatalog } from "./seed-catalog";
import { seedRecipes } from "./seed-recipes";
import { seedDemoMembers } from "./seed-demo-members";

describe("startup seeding on a fresh database", () => {
  it("seeds reference data but leaves the household roster empty", async () => {
    await db.delete(familyMembers);
    await seedCatalog();
    await seedRecipes();

    expect(await db.select().from(familyMembers)).toHaveLength(0);
    expect((await db.select().from(ingredientCatalog)).length).toBeGreaterThan(0);
    expect((await db.select().from(recipes)).length).toBeGreaterThan(0);
  });

  it("the demo seed still creates Parent / Kid 1 / Kid 2 with avoidances", async () => {
    await db.delete(familyMembers);
    await seedDemoMembers();

    const members = await db.select().from(familyMembers);
    expect(members.map((m) => m.name).sort()).toEqual(["Kid 1", "Kid 2", "Parent"]);
    expect((await db.select().from(memberAvoidances)).length).toBe(5);
  });
});
