import { runSyncCycle } from "@/lib/calendar/syncEngine";
import {
  BACKUP_JOB_ID,
  getBackupJobSchedule,
  isBackupEnabled,
  runBackupJob,
} from "@/lib/backups/backup";
import {
  checkForUpdates,
  isUpdateCheckEnabled,
  UPDATE_CHECK_JOB_ID,
  UPDATE_CHECK_SCHEDULE,
} from "@/lib/updates/update-check";
import { clearSyncFailed, notifySyncFailed, notifyUpdateAvailable } from "@/lib/notifications/jobs";
import { NOTIFICATION_RETENTION_DAYS, runCleanupJob, UNREAD_NOTIFICATION_RETENTION_DAYS } from "./cleanup";
import type { JobDefinition } from "./types";

/**
 * Code-defined scheduled jobs — there are no user-written jobs.
 */
export const JOBS: readonly JobDefinition[] = [
  {
    id: "calendar-sync",
    name: "Google Calendar sync",
    description: "Keeps the calendar and Google Calendar the same, when two-way sync is on",
    schedule: { kind: "interval", everyMinutes: 5 },
    run: async () => {
      const result = await runSyncCycle();
      await clearSyncFailed(); // it works again, or is turned off
      if (!result.ran) {
        const summary =
          result.reason === "disabled"
            ? "Google Calendar sync is turned off"
            : result.reason === "no linked Google account"
              ? "No Google Calendar connected"
              : result.reason ?? "Google Calendar is not configured";
        return { status: "skipped", summary };
      }
      return { summary: result.reason };
    },
    onRepeatedFailure: notifySyncFailed,
  },
  {
    id: "cleanup",
    name: "Database clean-up",
    description: `Removes expired sessions, expired password reset links, read notifications older than ${NOTIFICATION_RETENTION_DAYS} days (${UNREAD_NOTIFICATION_RETENTION_DAYS} for unread ones), and old entries in the AI assistant log`,
    schedule: { kind: "daily", hour: 3, minute: 0 },
    run: async (ctx) => {
      const result = await runCleanupJob(ctx.now);
      return { summary: result.summary };
    },
  },
  {
    id: BACKUP_JOB_ID,
    name: "Automatic backup",
    description: "Creates a verified .tar.gz archive of the database and uploads (excludes ENCRYPTION_KEY)",
    schedule: { kind: "daily", hour: 2, minute: 0 },
    resolveSchedule: getBackupJobSchedule,
    isEnabled: isBackupEnabled,
    run: async (ctx) => {
      const result = await runBackupJob({ now: ctx.now, trigger: ctx.trigger });
      return { summary: result.summary };
    },
  },
  {
    id: UPDATE_CHECK_JOB_ID,
    name: "Update check",
    description: "Checks GitHub Releases once a day for a newer version without sending household data",
    schedule: UPDATE_CHECK_SCHEDULE,
    isEnabled: isUpdateCheckEnabled,
    run: async (ctx) => {
      const result = await checkForUpdates({ now: ctx.now });
      if (result.outcome === "update_available" && result.status.latestVersion) {
        await notifyUpdateAvailable(result.status.latestVersion);
      }
      return { summary: result.summary };
    },
  },
];

export function getJobDefinition(id: string, jobs: readonly JobDefinition[] = JOBS): JobDefinition | undefined {
  return jobs.find((job) => job.id === id);
}
