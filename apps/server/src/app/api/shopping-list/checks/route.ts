import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { SetShoppingCheckSchema } from "@home-cms/shared";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { familyMembers, ingredientCatalog, shoppingListChecks } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function PUT(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = SetShoppingCheckSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid shopping check request", 400);
  }

  const { weekStart, catalogId, checked } = parsed.data;

  const catalogItem = await db.query.ingredientCatalog.findFirst({
    where: eq(ingredientCatalog.id, catalogId),
    columns: { id: true },
  });
  if (!catalogItem) {
    return err(ErrorCodes.NOT_FOUND, "Ingredient not found", 404);
  }

  if (!checked) {
    await db
      .delete(shoppingListChecks)
      .where(
        and(
          eq(shoppingListChecks.weekStart, weekStart),
          eq(shoppingListChecks.catalogId, catalogId),
        ),
      );
    return ok({
      weekStart,
      catalogId,
      checked: false,
      checkedAt: null,
      checkedByMemberId: null,
    });
  }

  const checkedByMemberId =
    authResult.kind === "user"
      ? ((
          await db.query.familyMembers.findFirst({
            where: eq(familyMembers.userId, authResult.user.id),
            columns: { id: true },
          })
        )?.id ?? null)
      : null;
  const checkedAt = new Date().toISOString();

  await db
    .insert(shoppingListChecks)
    .values({
      id: randomUUID(),
      weekStart,
      catalogId,
      checkedByMemberId,
      checkedAt,
    })
    .onConflictDoUpdate({
      target: [shoppingListChecks.weekStart, shoppingListChecks.catalogId],
      set: { checkedByMemberId, checkedAt },
    });

  return ok({
    weekStart,
    catalogId,
    checked: true,
    checkedAt,
    checkedByMemberId,
  });
}
