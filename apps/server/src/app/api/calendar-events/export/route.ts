import { type NextRequest, NextResponse } from "next/server";
import { and, asc, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { calendarEvents } from "@/lib/db/schema";
import { err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";
import { buildIcs, type IcsEvent } from "@/lib/calendar/ical";

// A plain .ics download of the household's standalone calendar events, for
// households that don't want to link Google Calendar. Authenticates like the
// meal-plan export (requireAuth: Bearer header or the accessToken cookie), so a
// plain <a href download> link from the browser works. Optional ?start= / ?end=
// (YYYY-MM-DD) bound the events by start date.
const ExportQuerySchema = z.object({
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "start must be YYYY-MM-DD").optional(),
  end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "end must be YYYY-MM-DD").optional(),
});

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const url = new URL(request.url);
  const parsed = ExportQuerySchema.safeParse({
    start: url.searchParams.get("start") ?? undefined,
    end: url.searchParams.get("end") ?? undefined,
  });
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.issues.map((i) => i.message).join("; "), 400);
  }
  const { start, end } = parsed.data;

  // Standalone events only (sourceType null); meal/task-linked rows are re-derived elsewhere.
  const conditions = [isNull(calendarEvents.deletedAt), isNull(calendarEvents.sourceType)];
  if (start) conditions.push(gte(calendarEvents.startAt, start));
  if (end) conditions.push(lte(calendarEvents.startAt, `${end}T23:59:59`));

  // Single-household app: the calendar is shared by the whole household, so there is no per-user filter.
  // Access is gated by requireRole(family_manager) above.
  const rows = await db
    .select()
    .from(calendarEvents)
    // no-dd-sa:datadog/typescript-accesscontrol
    .where(and(...conditions))
    .orderBy(asc(calendarEvents.startAt));

  const events: IcsEvent[] = rows.map((e) => ({
    uid: `${e.id}@home-cms`,
    summary: e.title,
    description: e.description ?? undefined,
    location: e.location ?? undefined,
    start: e.startAt,
    end: e.endAt,
    allDay: Boolean(e.allDay),
  }));

  const ics = buildIcs("Home CMS - household calendar", events);

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="home-cms-calendar.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
