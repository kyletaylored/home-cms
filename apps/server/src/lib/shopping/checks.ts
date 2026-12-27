import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { SetShoppingCheckSchema } from "@home-cms/shared";
import { notFoundError } from "@/lib/api/errors";
import { parseInput } from "@/lib/api/parse";
import { db } from "@/lib/db/client";
import { ingredientCatalog, shoppingListChecks } from "@/lib/db/schema";

/** Ticks or unticks an ingredient on a week's shopping list. */
export async function setShoppingCheck(input: unknown, memberId: string | null) {
  const { weekStart, catalogId, checked } = parseInput(
    SetShoppingCheckSchema,
    input,
    "Invalid shopping check request",
  );

  const catalogItem = await db.query.ingredientCatalog.findFirst({
    where: eq(ingredientCatalog.id, catalogId),
    columns: { id: true },
  });
  if (!catalogItem) throw notFoundError("Ingredient not found");

  if (!checked) {
    await db
      .delete(shoppingListChecks)
      .where(and(eq(shoppingListChecks.weekStart, weekStart), eq(shoppingListChecks.catalogId, catalogId)));
    return { weekStart, catalogId, checked: false, checkedAt: null, checkedByMemberId: null };
  }

  const checkedAt = new Date().toISOString();
  await db
    .insert(shoppingListChecks)
    .values({ id: randomUUID(), weekStart, catalogId, checkedByMemberId: memberId, checkedAt })
    .onConflictDoUpdate({
      target: [shoppingListChecks.weekStart, shoppingListChecks.catalogId],
      set: { checkedByMemberId: memberId, checkedAt },
    });
  return { weekStart, catalogId, checked: true, checkedAt, checkedByMemberId: memberId };
}
