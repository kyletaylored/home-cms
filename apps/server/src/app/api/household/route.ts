import { type NextRequest } from "next/server";
import { parseTheme } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { householdTimeZone } from "@/lib/date-household";
import { SETTING_KEYS } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { getUnitsPreferences } from "@/lib/units/getUnitsPreferences";
import { ok } from "@/lib/api/response";

/** What every signed-in person's app needs to know about the household. `GET /settings` is for admins only. */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const [timeZone, { currency }, theme] = await Promise.all([
    householdTimeZone(),
    getUnitsPreferences(),
    getSetting(SETTING_KEYS.THEME),
  ]);
  return ok({ timeZone, currency, theme: parseTheme(theme) });
}
