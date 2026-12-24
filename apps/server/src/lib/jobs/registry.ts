import { runSyncCycle } from "@/lib/calendar/syncEngine";
import { NOTIFICATION_RETENTION_DAYS, runCleanupJob } from "./cleanup";
import type { JobDefinition } from "./types";

/**
 * Code-defined scheduled jobs. Add new background jobs here (for example,
 * automatic backups in #118) — there are no user-written jobs.
 */
export const JOBS: readonly JobDefinition[] = [
  {
    id: "calendar-sync",
    name: "Google Calendar sync",
    description: "Pulls and pushes household events, meals, and tasks when Google Calendar is enabled and linked",
    schedule: { kind: "interval", everyMinutes: 5 },
    run: async () => {
      const result = await runSyncCycle();
      return {
        summary: result.ran ? result.reason : `Skipped (${result.reason ?? "not configured"})`,
      };
    },
  },
  {
    id: "cleanup",
    name: "Database clean-up",
    description: `Removes expired sessions, expired password reset links, and read notifications older than ${NOTIFICATION_RETENTION_DAYS} days`,
    schedule: { kind: "daily", hour: 3, minute: 0 },
    run: async (ctx) => {
      const result = await runCleanupJob(ctx.now);
      return { summary: result.summary };
    },
  },
];

export function getJobDefinition(id: string, jobs: readonly JobDefinition[] = JOBS): JobDefinition | undefined {
  return jobs.find((job) => job.id === id);
}
