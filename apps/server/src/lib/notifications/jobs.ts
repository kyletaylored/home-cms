import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { notifications, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, isSetupComplete, setSetting } from "@/lib/db/settings";
import { notifyAllowed } from "./emit";

const REPEAT_AFTER_MS = 24 * 60 * 60 * 1000;

/** The calendar sync failed twice in a row. Once can be a short internet problem; after that, one a day is enough. */
export async function notifySyncFailed(now: Date = new Date()): Promise<void> {
  const since = new Date(now.getTime() - REPEAT_AFTER_MS).toISOString();
  const recent = await db.query.notifications.findFirst({
    where: and(eq(notifications.type, "calendar_sync_failed"), gt(notifications.createdAt, since)),
  });
  if (recent) return;
  await notifyAllowed({
    type: "calendar_sync_failed",
    title: "Google Calendar sync isn't working",
    body: "Events may be out of date. Settings shows what went wrong.",
    linkHref: "/settings#scheduled-jobs",
    sourceType: "job",
    sourceId: "calendar-sync",
  });
}

/** The sync works again or was turned off, so nobody has to read that it didn't. */
export async function clearSyncFailed(): Promise<void> {
  await db
    .delete(notifications)
    .where(and(eq(notifications.type, "calendar_sync_failed"), isNull(notifications.readAt)));
}

/** Tells admins about a new version, once per version. */
export async function notifyUpdateAvailable(version: string): Promise<void> {
  if ((await getSetting(SETTING_KEYS.LAST_ANNOUNCED_VERSION)) === version) return;
  await setSetting(SETTING_KEYS.LAST_ANNOUNCED_VERSION, version);
  await notifyAllowed({
    type: "app_update",
    title: `Home CMS ${version} is available`,
    linkHref: "/settings#updates",
    sourceType: "app_version",
    sourceId: `available:${version}`,
  });
}

/** At startup: tells admins when another version runs than last time. A new home only records its version. */
export async function notifyVersionChange(version: string): Promise<void> {
  const previous = await getSetting(SETTING_KEYS.LAST_RUN_VERSION);
  if (previous === version) return;
  await setSetting(SETTING_KEYS.LAST_RUN_VERSION, version);
  if (!previous && !(await isSetupComplete())) return;
  // The news that this version is available is old now.
  await db.delete(notifications).where(and(eq(notifications.type, "app_update"), isNull(notifications.readAt)));
  await notifyAllowed({
    type: "app_update",
    title: `Home CMS now runs version ${version}`,
    body: previous ? `It was ${previous} before.` : undefined,
    linkHref: "/settings#updates",
    sourceType: "app_version",
    sourceId: `installed:${version}`,
  });
}
