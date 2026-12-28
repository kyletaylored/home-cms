import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { UpdateEntrySchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { mealPlanEntries } from "@/lib/db/schema";
import { deleteMealPlanEntry } from "@/lib/planner/service";
import { ok, err, respond } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ planId: string; id: string }> }
) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const existing = await db.query.mealPlanEntries.findFirst({
    where: eq(mealPlanEntries.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Entry not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateEntrySchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  await db
    .update(mealPlanEntries)
    .set(parsed.data)
    .where(eq(mealPlanEntries.id, params.id));

  const updated = await db.query.mealPlanEntries.findFirst({
    where: eq(mealPlanEntries.id, params.id),
  });
  return ok(updated);
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ planId: string; id: string }> }
) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return respond(async () => {
    await deleteMealPlanEntry(params.id, authResult.user.id);
    return {};
  });
}
