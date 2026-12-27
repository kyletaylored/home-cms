import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { UpdateChoreSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { householdToday } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { chores, choreAssignments } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

import { sortAssignmentsByTurnOrder } from "@/lib/chores/rotation";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const chore = await db.query.chores.findFirst({ where: eq(chores.id, params.id) });
  if (!chore) return err(ErrorCodes.NOT_FOUND, "Chore not found", 404);

  const assignments = sortAssignmentsByTurnOrder(
    await db.select().from(choreAssignments).where(eq(choreAssignments.choreId, params.id)),
  );

  return ok({
    ...chore,
    assignments: assignments.map((a) => ({
      ...a,
      recurrenceDays: a.recurrenceDays ? JSON.parse(a.recurrenceDays) : null,
    })),
  });
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.chores.findFirst({ where: eq(chores.id, params.id) });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Chore not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateChoreSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid chore update", 400);
  }

  // Partial update — make sure the merged result still offers at least one
  // reward currency, since UpdateChoreSchema (unlike CreateChoreSchema)
  // doesn't refine that on its own.
  const nextPoints =
    parsed.data.pointsValue !== undefined ? parsed.data.pointsValue : existing.pointsValue;
  const nextCurrency =
    parsed.data.currencyValueCents !== undefined
      ? parsed.data.currencyValueCents
      : existing.currencyValueCents;
  if (nextPoints == null && nextCurrency == null) {
    return err(
      ErrorCodes.VALIDATION_ERROR,
      "A chore must offer at least one of pointsValue or currencyValueCents",
      400,
    );
  }

  const updateValues = { ...parsed.data };
  if (
    updateValues.rotationMode === "weekly" &&
    updateValues.rotationAnchorDate === undefined &&
    !existing.rotationAnchorDate
  ) {
    updateValues.rotationAnchorDate = await householdToday();
  }

  await db.update(chores).set(updateValues).where(eq(chores.id, params.id));

  const updated = await db.query.chores.findFirst({ where: eq(chores.id, params.id) });
  return ok(updated);
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.chores.findFirst({ where: eq(chores.id, params.id) });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Chore not found", 404);

  // chore_assignments and chore_completions cascade at the DB level (fresh
  // CREATE TABLE, not an ALTER TABLE that lost its ON DELETE action) —
  // verified directly against a test DB, no manual cleanup needed here.
  await db.delete(chores).where(eq(chores.id, params.id));
  return ok({});
}
