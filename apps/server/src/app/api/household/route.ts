import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { householdTimeZone } from "@/lib/date-household";
import { getUnitsPreferences } from "@/lib/units/getUnitsPreferences";
import { ok } from "@/lib/api/response";

/** What every signed-in person's app needs to know about the household. `GET /settings` is for admins only. */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const [timeZone, { currency }] = await Promise.all([householdTimeZone(), getUnitsPreferences()]);
  return ok({ timeZone, currency });
}
