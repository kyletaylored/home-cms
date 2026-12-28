import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import { recipes } from "@/lib/db/schema";
import { searchRecipes } from "./service";

const page = { page: 1, limit: 50 };
const names = async (query: { complexityMin?: number; complexityMax?: number }) =>
  (await searchRecipes({ ...page, search: "Filter test", ...query })).items.map((recipe) => recipe.name).sort();

describe("searchRecipes complexity filters", () => {
  beforeEach(async () => {
    await db.delete(recipes);
    await db.insert(recipes).values([
      { id: randomUUID(), name: "Filter test easy", complexity: 1 },
      { id: randomUUID(), name: "Filter test hard", complexity: 5 },
      { id: randomUUID(), name: "Filter test unrated", complexity: null },
    ]);
  });

  it("returns every recipe when there is no filter", async () => {
    expect(await names({})).toHaveLength(3);
  });

  it("treats 0 as a filter, not as no filter", async () => {
    expect(await names({ complexityMin: 0 })).toEqual(["Filter test easy", "Filter test hard"]);
    expect(await names({ complexityMax: 0 })).toEqual([]);
  });

  it("keeps recipes within the range", async () => {
    expect(await names({ complexityMin: 2, complexityMax: 5 })).toEqual(["Filter test hard"]);
  });
});
