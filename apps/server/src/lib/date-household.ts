import { SETTING_KEYS } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { currentWeekStart, todayInZone } from "@/lib/date";

/** Current week's Monday, computed in the household timezone setting. */
export async function householdWeekStart(now: Date = new Date()): Promise<string> {
  const tz = (await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE)) || "UTC";
  return currentWeekStart(now, tz);
}

/** Today's date (YYYY-MM-DD), computed in the household timezone setting. */
export async function householdToday(now: Date = new Date()): Promise<string> {
  const tz = (await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE)) || "UTC";
  return todayInZone(now, tz);
}
