import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { UpdateCalendarEventSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { calendarEvents } from "@/lib/db/schema";
import { toApiEvent } from "@/lib/calendar/eventContent";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const event = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, params.id) });
  if (!event || event.deletedAt) return err(ErrorCodes.NOT_FOUND, "Event not found", 404);
  return ok(toApiEvent(event));
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const existing = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, params.id) });
  if (!existing || existing.deletedAt) return err(ErrorCodes.NOT_FOUND, "Event not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateCalendarEventSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  await db
    .update(calendarEvents)
    .set({ ...parsed.data, updatedAt: new Date().toISOString() })
    .where(eq(calendarEvents.id, params.id));

  const updated = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, params.id) });
  return ok(updated && toApiEvent(updated));
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const existing = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, params.id) });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Event not found", 404);

  // Soft delete, not a hard delete — a Google-linked event needs to survive
  // long enough for the sync engine to push the cancellation upstream (see
  // the plan's push step: soft-deleted + googleEventId set -> DELETE to
  // Google, best-effort). A standalone event with no googleEventId can be
  // hard-deleted safely, but soft-delete is harmless for it too and keeps
  // this one code path simple.
  await db
    .update(calendarEvents)
    .set({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(eq(calendarEvents.id, params.id));

  return ok({});
}
