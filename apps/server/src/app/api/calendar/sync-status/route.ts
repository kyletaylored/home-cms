import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { getCalendarSyncStatus } from "@/lib/calendar/syncStatus";
import { ok } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const status = await getCalendarSyncStatus();
  return ok(status);
}
