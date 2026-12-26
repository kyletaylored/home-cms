import { eq, and, isNotNull, isNull, ne, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarEvents, googleCalendarSyncState, scheduledJobs, users, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";

export interface CalendarSyncSettings {
  enabled: boolean;
  calendarId: string | null;
  /** The person whose Google account runs the sync: the admin who turned it on. */
  ownerId: string | null;
  ownerName: string | null;
}

export async function getCalendarSyncSettings(): Promise<CalendarSyncSettings> {
  const [enabled, calendarId, ownerId] = await Promise.all([
    getSetting(SETTING_KEYS.GCAL_ENABLED),
    getSetting(SETTING_KEYS.GCAL_SYNC_CALENDAR_ID),
    getSetting(SETTING_KEYS.GCAL_SYNC_USER_ID),
  ]);
  // Gone when that person was removed, or has no Google connection.
  const owner = ownerId
    ? await db.query.users.findFirst({
        columns: { id: true, name: true },
        where: and(eq(users.id, ownerId), isNotNull(users.googleRefreshToken)),
      })
    : undefined;
  return {
    enabled: enabled === "1",
    calendarId: calendarId || null,
    ownerId: owner?.id ?? null,
    ownerName: owner?.name ?? null,
  };
}

export async function getSyncOwnerId(): Promise<string | null> {
  return (await getCalendarSyncSettings()).ownerId;
}

export async function isCalendarSyncRunning(): Promise<boolean> {
  const job = await db.query.scheduledJobs.findFirst({ where: eq(scheduledJobs.id, "calendar-sync") });
  return job?.lastStatus === "running";
}

/** Turning sync off keeps the links between events, so turning it on again with the same calendar makes no duplicates. */
export async function turnOffCalendarSync(): Promise<void> {
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "0");
}

/** Turns sync on with this person's Google calendar. Another calendar than last time starts from scratch. */
export async function turnOnCalendarSync(ownerId: string, calendarId: string): Promise<void> {
  const [lastOwnerId, lastCalendarId] = await Promise.all([
    getSetting(SETTING_KEYS.GCAL_SYNC_USER_ID),
    getSetting(SETTING_KEYS.GCAL_SYNC_CALENDAR_ID),
  ]);
  if (lastCalendarId && lastCalendarId !== calendarId) {
    await forgetLastCalendar();
  } else if (lastOwnerId && lastOwnerId !== ownerId) {
    // The same calendar through another account: Google's event ids belong to the calendar, so the links still hold.
    await db.delete(googleCalendarSyncState).where(ne(googleCalendarSyncState.ownerUserId, lastOwnerId));
    await db.update(googleCalendarSyncState).set({ ownerUserId: ownerId, syncToken: null });
  }
  await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, ownerId);
  await setSetting(SETTING_KEYS.GCAL_SYNC_CALENDAR_ID, calendarId);
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "1");
}

/**
 * Events that came from the last calendar leave Home CMS (they are still in Google). Events made here stay, and are
 * sent to the new calendar as new ones. Going back to the last calendar finds its copies by their Home CMS id.
 */
async function forgetLastCalendar(): Promise<void> {
  await db.delete(calendarEvents).where(eq(calendarEvents.fromGoogle, 1));
  // Meals and tasks waiting to be deleted in Google. Without a link they would look like ones that Google deleted.
  await db
    .delete(calendarEvents)
    .where(and(isNotNull(calendarEvents.sourceType), isNotNull(calendarEvents.deletedAt), isNotNull(calendarEvents.googleEventId)));
  // What Google itself deleted keeps its snapshot, the sign of that (see syncEngine.ts).
  await db
    .update(calendarEvents)
    .set({ googleEventId: null, googleUpdatedAt: null, googleSnapshot: null })
    .where(or(isNotNull(calendarEvents.googleEventId), isNull(calendarEvents.deletedAt)));
  await db.delete(googleCalendarSyncState);
}
