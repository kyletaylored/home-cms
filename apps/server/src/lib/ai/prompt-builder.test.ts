import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { ingredientGroups } from "@/lib/db/schema";
import { seedCatalog } from "@/lib/db/seed-catalog";
import { addAvoidance, createFamilyMember } from "@/test/fixtures";
import { formatAvoidancesForPrompt } from "./prompt-builder";

beforeAll(async () => {
  await seedCatalog();
});

describe("formatAvoidancesForPrompt", () => {
  it("expands linked group avoidances with concrete example ingredients and separates avoid from dislike", async () => {
    const dairyGroup = await db.query.ingredientGroups.findFirst({
      where: eq(ingredientGroups.slug, "dairy"),
    });
    expect(dairyGroup).toBeDefined();

    const memberId = await createFamilyMember("Prompt Kid", 1);
    await addAvoidance(memberId, "Dairy", "avoid", { groupId: dairyGroup!.id });
    await addAvoidance(memberId, "cilantro", "dislike");

    const formatted = await formatAvoidancesForPrompt();
    expect(formatted.avoid).toContain("Prompt Kid: avoid Dairy (such as ");
    expect(formatted.avoid).toMatch(/milk|butter|cheddar cheese/);
    expect(formatted.dislike).toContain("Prompt Kid: cilantro");
  });
});
