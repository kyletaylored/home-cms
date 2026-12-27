import { type NextRequest } from "next/server";
import { CalendarSyncSettingsRequestSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { listWritableCalendars } from "@/lib/calendar/sync";
import { sanitizeCalendarSyncError } from "@/lib/calendar/syncError";
import {
  getCalendarSyncSettings,
  isCalendarSyncRunning,
  turnOffCalendarSync,
  turnOnCalendarSync,
} from "@/lib/calendar/syncSettings";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function PUT(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = CalendarSyncSettingsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.issues[0]!.message, 400);
  }

  const { enabled, calendarId } = parsed.data;
  if (enabled && calendarId) {
    try {
      const calendars = await listWritableCalendars(user.id);
      if (!calendars.some((calendar) => calendar.id === calendarId)) {
        return err(ErrorCodes.VALIDATION_ERROR, "That calendar isn't one you can change in Google", 400);
      }
    } catch (e) {
      return err(ErrorCodes.CALENDAR_ERROR, sanitizeCalendarSyncError(e).message, 400);
    }
    // A running sync still writes to the old calendar's events.
    if (await isCalendarSyncRunning()) {
      return err(ErrorCodes.CONFLICT, "A sync is running now. Try again in a minute.", 409);
    }
    await turnOnCalendarSync(user.id, calendarId);
  } else {
    await turnOffCalendarSync();
  }

  const settings = await getCalendarSyncSettings();
  return ok({ enabled: settings.enabled, calendarId: settings.calendarId, ownerName: settings.ownerName });
}
