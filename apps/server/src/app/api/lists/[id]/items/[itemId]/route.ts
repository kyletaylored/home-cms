import { type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { UpdateListItemSchema } from "@home-cms/shared";
import { childActsForOther } from "@/lib/auth/child-access";
import { requireAuth, requireAuthOrDevice } from "@/lib/auth/middleware";
import { isChild } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { listItems } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

async function findItem(listId: string, itemId: string) {
  return db.query.listItems.findFirst({
    where: and(eq(listItems.id, itemId), eq(listItems.listId, listId)),
  });
}

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string; itemId: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const existing = await findItem(params.id, params.itemId);
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Item not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateListItemSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }
  const onlyChecks = authResult.kind === "device" || isChild(authResult.user);
  if (onlyChecks && Object.keys(parsed.data).some((field) => field !== "checked")) {
    return err(ErrorCodes.FORBIDDEN, "A kitchen screen or a child can only check items off", 403);
  }

  await db.update(listItems).set(parsed.data).where(eq(listItems.id, params.itemId));

  const updated = await db.query.listItems.findFirst({ where: eq(listItems.id, params.itemId) });
  return ok(updated);
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string; itemId: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const existing = await findItem(params.id, params.itemId);
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Item not found", 404);

  if (await childActsForOther(authResult.user, existing.addedByMemberId)) {
    return err(ErrorCodes.FORBIDDEN, "You can only remove items you added", 403);
  }

  await db.delete(listItems).where(eq(listItems.id, params.itemId));
  return ok({});
}
