import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateChoreAssignmentSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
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
  if (!chore) return ok([]);

  const assignments = sortAssignmentsByTurnOrder(
    await db.select().from(choreAssignments).where(eq(choreAssignments.choreId, chore.id)),
  );

  return ok(
    assignments.map((a) => ({
      ...a,
      recurrenceDays: a.recurrenceDays ? JSON.parse(a.recurrenceDays) : null,
    })),
  );
}

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const chore = await db.query.chores.findFirst({ where: eq(chores.id, params.id) });
  if (!chore) return err(ErrorCodes.NOT_FOUND, "Chore not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = CreateChoreAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid assignment details", 400);
  }

  const allExisting = await db
    .select()
    .from(choreAssignments)
    .where(eq(choreAssignments.choreId, params.id));
  if (allExisting.some((a) => a.memberId === parsed.data.memberId)) {
    return err(
      ErrorCodes.CONFLICT,
      "This chore is already assigned to that person — update the existing assignment instead",
      409,
    );
  }

  const maxOrder = allExisting.reduce((max, a) => Math.max(max, a.turnOrder ?? 0), -1);
  const values = {
    id: randomUUID(),
    choreId: params.id,
    memberId: parsed.data.memberId,
    recurrence: parsed.data.recurrence,
    recurrenceDays: parsed.data.recurrenceDays ? JSON.stringify(parsed.data.recurrenceDays) : null,
    turnOrder: parsed.data.turnOrder ?? maxOrder + 1,
  };
  const [assignment] = await db.insert(choreAssignments).values(values).returning();

  return ok({ ...assignment, recurrenceDays: parsed.data.recurrenceDays ?? null }, 201);
}
