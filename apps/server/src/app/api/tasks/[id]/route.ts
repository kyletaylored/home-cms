import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { UpdateTaskSchema } from "@home-cms/shared";
import { requireAuth, requireAuthOrDevice } from "@/lib/auth/middleware";
import { isChild } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { tasks } from "@/lib/db/schema";
import { deleteMaterializedCalendarEvents } from "@/lib/calendar/materialize";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const task = await db.query.tasks.findFirst({ where: eq(tasks.id, params.id) });
  if (!task) return err(ErrorCodes.NOT_FOUND, "Task not found", 404);
  return ok(task);
}

// Also how a task gets marked complete/reopened — set/clear completedAt.
export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const existing = await db.query.tasks.findFirst({ where: eq(tasks.id, params.id) });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Task not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }
  const onlyTicks = authResult.kind === "device" || isChild(authResult.user);
  if (onlyTicks && Object.keys(parsed.data).some((field) => field !== "completedAt")) {
    return err(ErrorCodes.FORBIDDEN, "A kitchen screen or a child can only mark tasks done or not done", 403);
  }

  await db.update(tasks).set(parsed.data).where(eq(tasks.id, params.id));

  const updated = await db.query.tasks.findFirst({ where: eq(tasks.id, params.id) });
  return ok(updated);
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const existing = await db.query.tasks.findFirst({ where: eq(tasks.id, params.id) });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Task not found", 404);

  await db.delete(tasks).where(eq(tasks.id, params.id));
  await deleteMaterializedCalendarEvents("task", params.id);
  return ok({});
}
