import { eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarEvents, settings as settingsTable, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { todayInZone } from "@/lib/date";
import { isValidTimeZone } from "@/lib/timezone";
import { dateOnly } from "./dateRange";
import { moveSnapshotToZone, moveToZone } from "./eventContent";

/**
 * Times are kept as the household's wall-clock time. When its time zone changes, events made in Google are the same
 * moment on another clock, and so are past ones. Coming events made here keep the time someone typed, and are sent to
 * Google again. Runs when the time zone is saved, so nobody corrects a time that is about to move, and before each sync.
 */
export async function followTimeZone(timeZone: string, today = todayInZone(new Date(), timeZone)): Promise<void> {
  const last = await getSetting(SETTING_KEYS.GCAL_SYNC_TIME_ZONE);
  if (last === timeZone) return;
  if (last && isValidTimeZone(last)) {
    const rows = await db.select().from(calendarEvents).where(isNotNull(calendarEvents.googleSnapshot));
    db.transaction((tx) => {
      for (const row of rows) {
        const moved =
          (row.fromGoogle || dateOnly(row.endAt) < today) && !row.allDay
            ? { startAt: moveToZone(row.startAt, last, timeZone), endAt: moveToZone(row.endAt, last, timeZone) }
            : {};
        tx.update(calendarEvents)
          .set({ ...moved, googleSnapshot: moveSnapshotToZone(row.googleSnapshot!, last, timeZone) })
          .where(eq(calendarEvents.id, row.id))
          .run();
      }
      // In the same transaction: moving the events twice would be wrong.
      tx.update(settingsTable).set({ value: timeZone }).where(eq(settingsTable.key, SETTING_KEYS.GCAL_SYNC_TIME_ZONE)).run();
    });
    return;
  }
  await setSetting(SETTING_KEYS.GCAL_SYNC_TIME_ZONE, timeZone);
}
