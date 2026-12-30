import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { and, gte, lte, eq } from "drizzle-orm";
import { CreateCalendarEventSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { calendarEvents, familyMembers } from "@/lib/db/schema";
import { toApiEvent } from "@/lib/calendar/eventContent";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Standalone events only (sourceType null) — meal/task-linked rows are
// created by their own domain routes, not here. Write access is any
// authenticated user, matching meal_plan_entries — a family calendar event
// is inherently collaborative, same as a planned dinner.
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const url = new URL(request.url);
  const start = url.searchParams.get("start");
  const end = url.searchParams.get("end");

  const conditions = [];
  if (start) conditions.push(gte(calendarEvents.startAt, start));
  if (end) conditions.push(lte(calendarEvents.startAt, end));

  const events = conditions.length
    ? await db.select().from(calendarEvents).where(and(...conditions))
    : await db.select().from(calendarEvents);

  return ok(events.filter((e) => !e.deletedAt).map(toApiEvent));
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = CreateCalendarEventSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const creatorMember = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
  });

  const values = {
    id: randomUUID(),
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    location: parsed.data.location ?? null,
    startAt: parsed.data.startAt,
    endAt: parsed.data.endAt,
    allDay: parsed.data.allDay ?? 0,
    sourceType: null,
    sourceId: null,
    createdByMemberId: creatorMember?.id ?? null,
    assignedMemberId: parsed.data.assignedMemberId ?? null,
    // Set here because SQLite's own default only has seconds, and calendar sync compares it with Google's.
    updatedAt: new Date().toISOString(),
  };
  const [event] = await db.insert(calendarEvents).values(values).returning();

  return ok(toApiEvent(event!), 201);
}
