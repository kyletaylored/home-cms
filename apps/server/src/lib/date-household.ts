import { SETTING_KEYS } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { currentWeekStart, todayInZone } from "@/lib/date";

/** The household timezone setting, or UTC when none is saved. */
export async function householdTimeZone(): Promise<string> {
  return (await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE)) || "UTC";
}

/** Current week's Monday, computed in the household timezone setting. */
export async function householdWeekStart(now: Date = new Date()): Promise<string> {
  return currentWeekStart(now, await householdTimeZone());
}

/** Today's date (YYYY-MM-DD), computed in the household timezone setting. */
export async function householdToday(now: Date = new Date()): Promise<string> {
  return todayInZone(now, await householdTimeZone());
}
