import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "./client";
import { ingredientCatalog, ingredientGroups, memberAvoidances } from "./schema";
import { seedCatalog } from "./seed-catalog";
import { backfillMemberAvoidances, seedCatalogGroupMemberships, seedIngredientGroups } from "./seed-groups";
import { createFamilyMember } from "@/test/fixtures";

beforeAll(async () => {
  await seedCatalog();
});

describe("seedIngredientGroups and backfillMemberAvoidances", () => {
  it("is idempotent when run multiple times", async () => {
    const beforeGroups = await db.select().from(ingredientGroups);
    await seedIngredientGroups();
    await seedCatalogGroupMemberships();
    const afterGroups = await db.select().from(ingredientGroups);
    expect(afterGroups.length).toBe(beforeGroups.length);
  });

  it("converts matching group aliases and catalog items, and preserves unmatched/ambiguous rows for review", async () => {
    const memberId = await createFamilyMember("Backfill Tester", 1);
    const dairyGroup = await db.query.ingredientGroups.findFirst({ where: eq(ingredientGroups.slug, "dairy") });
    const peanutsGroup = await db.query.ingredientGroups.findFirst({ where: eq(ingredientGroups.slug, "peanuts") });
    const shrimpItem = await db.query.ingredientCatalog.findFirst({
      where: eq(ingredientCatalog.nameNormalized, "shrimp"),
    });
    expect(dairyGroup).toBeDefined();
    expect(peanutsGroup).toBeDefined();
    expect(shrimpItem).toBeDefined();

    const ids = {
      dairy: randomUUID(),
      dairyDup: randomUUID(),
      peanut: randomUUID(),
      shrimp: randomUUID(),
      ambiguousNuts: randomUUID(),
      unknown: randomUUID(),
    };

    await db.insert(memberAvoidances).values([
      { id: ids.dairy, memberId, avoidanceValue: "dairy", severity: "dislike" },
      { id: ids.dairyDup, memberId, avoidanceValue: "milk products", severity: "avoid", reason: "allergy" },
      { id: ids.peanut, memberId, avoidanceValue: "Peanut", severity: "avoid" },
      { id: ids.shrimp, memberId, avoidanceValue: "shrimp", severity: "avoid" },
      { id: ids.ambiguousNuts, memberId, avoidanceValue: "nuts", severity: "avoid" },
      { id: ids.unknown, memberId, avoidanceValue: "Unusual Berry XYZ", severity: "dislike" },
    ]);

    const result = await backfillMemberAvoidances();
    expect(result.converted).toBeGreaterThanOrEqual(3);
    expect(result.merged).toBeGreaterThanOrEqual(1);
    expect(result.unmatched).toBeGreaterThanOrEqual(2);

    const rows = await db.select().from(memberAvoidances).where(eq(memberAvoidances.memberId, memberId));

    // Dairy + milk products merged into one linked row, escalated to "avoid" with reason preserved!
    const dairyRows = rows.filter((r) => r.groupId === dairyGroup!.id);
    expect(dairyRows).toHaveLength(1);
    expect(dairyRows[0].severity).toBe("avoid");
    expect(dairyRows[0].reason).toBe("allergy");

    // Peanut -> peanuts group
    const peanutRows = rows.filter((r) => r.groupId === peanutsGroup!.id);
    expect(peanutRows).toHaveLength(1);

    // Shrimp -> catalog item
    const shrimpRows = rows.filter((r) => r.catalogId === shrimpItem!.id);
    expect(shrimpRows).toHaveLength(1);

    // Ambiguous "nuts" and unknown entry preserved intact with null FKs!
    const unmatchedRows = rows.filter((r) => r.catalogId === null && r.groupId === null);
    expect(unmatchedRows.map((r) => r.avoidanceValue).sort()).toEqual(["Unusual Berry XYZ", "nuts"]);
  });
});
