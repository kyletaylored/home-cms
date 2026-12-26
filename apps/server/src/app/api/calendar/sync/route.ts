import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { syncWeekToCalendar } from "@/lib/calendar/sync";
import { sanitizeCalendarSyncError } from "@/lib/calendar/syncStatus";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const SyncRequestSchema = z.object({ weekStart: z.string().min(1) });

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = SyncRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid sync request: weekStart is required", 400);
  }

  try {
    const result = await syncWeekToCalendar(parsed.data.weekStart, user.id);
    return ok(result);
  } catch (e) {
    const safeError = sanitizeCalendarSyncError(e);
    return err(ErrorCodes.CALENDAR_ERROR, safeError.message, 400);
  }
}
