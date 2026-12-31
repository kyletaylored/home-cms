import { and, eq, notInArray } from "drizzle-orm";
import type { JobSchedule, ScheduledJob, ScheduledJobStatus } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { scheduledJobs, SETTING_KEYS, type ScheduledJobRow } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { JOBS, getJobDefinition } from "./registry";
import { redactErrorMessage } from "./redact";
import { computeNextRun, formatSchedule, isRunMissed, resolveTimeZone } from "./schedule";
import type { JobDefinition, JobTrigger } from "./types";

export { redactErrorMessage };

const DEFAULT_POLL_INTERVAL_MS = 30_000;
const STATE_KEY = Symbol.for("home-cms.jobRunner");

interface RunnerState {
  runningJobs: Set<string>;
  firstSeenAt: Map<string, Date>;
  intervalHandle: ReturnType<typeof setInterval> | null;
  startPromise: Promise<void> | null;
}

// Stored on globalThis so instrumentation/startup and route bundles in the same
// Node process share one lock set and one timer handle (same pattern as jwt.ts).
function getRunnerState(): RunnerState {
  const g = globalThis as unknown as Record<symbol, RunnerState | undefined>;
  return (g[STATE_KEY] ??= {
    runningJobs: new Set<string>(),
    firstSeenAt: new Map<string, Date>(),
    intervalHandle: null,
    startPromise: null,
  });
}

function parseStatus(value: string | null): ScheduledJobStatus | null {
  if (value === "running" || value === "success" || value === "skipped" || value === "failed") {
    return value;
  }
  return null;
}

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function safeResolveSchedule(def: JobDefinition): Promise<JobSchedule> {
  if (!def.resolveSchedule) return def.schedule;
  try {
    return await def.resolveSchedule();
  } catch (error) {
    console.warn(`Failed to resolve schedule for job "${def.id}", falling back to default:`, redactErrorMessage(error));
    return def.schedule;
  }
}

async function safeIsEnabled(def: JobDefinition): Promise<boolean> {
  if (!def.isEnabled) return true;
  try {
    return await def.isEnabled();
  } catch (error) {
    console.warn(`Failed to check enabled state for job "${def.id}", skipping tick:`, redactErrorMessage(error));
    return false;
  }
}

export async function getHouseholdTimeZone(): Promise<string> {
  return resolveTimeZone(await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE));
}

function toJobSnapshot(
  def: JobDefinition,
  row: ScheduledJobRow | undefined,
  timeZone: string,
  now: Date,
  inProcessRunning: boolean,
  resolvedSchedule: JobSchedule = def.schedule,
): ScheduledJob {
  const state = getRunnerState();
  const lastStarted = parseDate(row?.lastStartedAt ?? null);
  const lastStatus = parseStatus(row?.lastStatus ?? null);
  const running = inProcessRunning || lastStatus === "running";

  const anchor = lastStarted ?? state.firstSeenAt.get(def.id) ?? now;
  const candidateNext = computeNextRun(resolvedSchedule, anchor, timeZone);
  const nextRun =
    running || candidateNext.getTime() <= now.getTime()
      ? computeNextRun(resolvedSchedule, now, timeZone)
      : candidateNext;

  return {
    id: def.id,
    name: def.name,
    description: def.description,
    schedule: resolvedSchedule,
    scheduleLabel: formatSchedule(resolvedSchedule),
    timeZone,
    lastStatus,
    lastStartedAt: row?.lastStartedAt ?? null,
    lastFinishedAt: row?.lastFinishedAt ?? null,
    lastDurationMs: row?.lastDurationMs ?? null,
    lastSummary: row?.lastSummary ?? null,
    lastError: row?.lastError ?? null,
    nextRunAt: nextRun.toISOString(),
    running,
  };
}

/**
 * Marks any job rows left stuck in `running` from a previous crash or restart
 * as `failed`, while leaving jobs currently executing in this process alone.
 */
export async function recoverStaleRunningJobs(now: Date = new Date()): Promise<number> {
  const state = getRunnerState();
  const nowIso = now.toISOString();
  const activeIds = [...state.runningJobs];

  const where =
    activeIds.length > 0
      ? and(eq(scheduledJobs.lastStatus, "running"), notInArray(scheduledJobs.id, activeIds))
      : eq(scheduledJobs.lastStatus, "running");

  const result = await db
    .update(scheduledJobs)
    .set({
      lastStatus: "failed",
      lastFinishedAt: nowIso,
      lastError: "Interrupted before finishing (server restarted)",
      updatedAt: nowIso,
    })
    .where(where);

  return result.changes;
}

export interface ListJobsOptions {
  jobs?: readonly JobDefinition[];
  now?: Date;
  timeZone?: string;
}

export async function listJobs(options: ListJobsOptions = {}): Promise<ScheduledJob[]> {
  const jobs = options.jobs ?? JOBS;
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ? resolveTimeZone(options.timeZone) : await getHouseholdTimeZone();
  const state = getRunnerState();

  const rows = await db.select().from(scheduledJobs);
  const byId = new Map(rows.map((row) => [row.id, row]));

  return Promise.all(
    jobs.map(async (def) => {
      const resolvedSchedule = await safeResolveSchedule(def);
      return toJobSnapshot(
        def,
        byId.get(def.id),
        timeZone,
        now,
        state.runningJobs.has(def.id),
        resolvedSchedule,
      );
    }),
  );
}

export interface RunJobOptions {
  jobs?: readonly JobDefinition[];
  trigger?: JobTrigger;
  now?: Date;
  timeZone?: string;
}

export type RunJobOutcome =
  | { started: true; job: ScheduledJob }
  | { started: false; reason: "not_found" | "already_running" };

/**
 * Atomically locks and executes a single code-defined job. Never overlaps
 * itself (guarded by both an in-process Set and the persisted `running` status).
 * Job failures are caught, recorded to SQLite, and returned in the job snapshot.
 */
export async function runJob(id: string, options: RunJobOptions = {}): Promise<RunJobOutcome> {
  const jobs = options.jobs ?? JOBS;
  const def = getJobDefinition(id, jobs);
  if (!def) return { started: false, reason: "not_found" };

  const state = getRunnerState();
  // Acquire the in-process lock synchronously before any await so two
  // concurrent callers in the same tick can never both enter.
  if (state.runningJobs.has(id)) return { started: false, reason: "already_running" };
  state.runningJobs.add(id);

  let claimed = false;
  let failedBefore = false;
  let timeZone = "UTC";
  try {
    // Resolve timezone before claiming the persisted row so a settings read
    // error can never leave the job stuck in `running`.
    timeZone = options.timeZone ? resolveTimeZone(options.timeZone) : await getHouseholdTimeZone();

    const startedAt = options.now ?? new Date();
    const startedIso = startedAt.toISOString();

    // Claim the persisted row inside an IMMEDIATE SQLite transaction so a
    // pre-existing `running` row cannot be overwritten or double-run.
    const claim = db.$client.transaction(() => {
      const existing = db.$client
        .prepare("SELECT last_status FROM scheduled_jobs WHERE id = ?")
        .get(id) as { last_status: string | null } | undefined;

      if (existing?.last_status === "running") {
        return false;
      }
      failedBefore = existing?.last_status === "failed";

      db.$client
        .prepare(
          `INSERT INTO scheduled_jobs (id, last_status, last_started_at, last_error, updated_at)
           VALUES (?, 'running', ?, NULL, ?)
           ON CONFLICT(id) DO UPDATE SET
             last_status = 'running',
             last_started_at = excluded.last_started_at,
             last_error = NULL,
             updated_at = excluded.updated_at`,
        )
        .run(id, startedIso, startedIso);
      return true;
    });
    claimed = claim.immediate();

    if (!claimed) return { started: false, reason: "already_running" };

    const wallStart = Date.now();
    const trigger: JobTrigger = options.trigger ?? "manual";

    try {
      const result = await def.run({ now: startedAt, timeZone, trigger });
      const finishedAt = options.now ? new Date(options.now.getTime() + (Date.now() - wallStart)) : new Date();
      const finishedIso = finishedAt.toISOString();
      const durationMs = Math.max(0, Date.now() - wallStart);

      await db
        .update(scheduledJobs)
        .set({
          lastStatus: result?.status === "skipped" ? "skipped" : "success",
          lastFinishedAt: finishedIso,
          lastDurationMs: durationMs,
          lastSummary: result?.summary ?? null,
          lastError: null,
          updatedAt: finishedIso,
        })
        .where(eq(scheduledJobs.id, id));
    } catch (error) {
      const finishedAt = options.now ? new Date(options.now.getTime() + (Date.now() - wallStart)) : new Date();
      const finishedIso = finishedAt.toISOString();
      const durationMs = Math.max(0, Date.now() - wallStart);
      const message = redactErrorMessage(error);

      console.error(`Scheduled job "${id}" failed:`, message);
      await db
        .update(scheduledJobs)
        .set({
          lastStatus: "failed",
          lastFinishedAt: finishedIso,
          lastDurationMs: durationMs,
          lastSummary: null,
          lastError: message,
          updatedAt: finishedIso,
        })
        .where(eq(scheduledJobs.id, id));
      if (failedBefore) {
        await def.onRepeatedFailure?.(startedAt).catch((notifyError) => {
          console.error(`Couldn't notify anyone that "${id}" failed:`, redactErrorMessage(notifyError));
        });
      }
    }
  } finally {
    state.runningJobs.delete(id);
  }

  const row = await db.query.scheduledJobs.findFirst({ where: eq(scheduledJobs.id, id) });
  const resolvedSchedule = await safeResolveSchedule(def);
  return {
    started: true,
    job: toJobSnapshot(def, row, timeZone, options.now ?? new Date(), false, resolvedSchedule),
  };
}

export interface TickOptions {
  jobs?: readonly JobDefinition[];
  now?: Date;
  timeZone?: string;
  trigger?: "schedule" | "catchup";
}

/**
 * Checks every registered job and runs any whose next scheduled slot has
 * arrived (at most once per job per tick). Returns the ids of jobs that ran.
 */
export async function tickScheduledJobs(options: TickOptions = {}): Promise<string[]> {
  const jobs = options.jobs ?? JOBS;
  const now = options.now ?? new Date();
  const trigger = options.trigger ?? "schedule";
  const timeZone = options.timeZone ? resolveTimeZone(options.timeZone) : await getHouseholdTimeZone();
  const state = getRunnerState();

  const ranIds: string[] = [];

  for (const def of jobs) {
    if (state.runningJobs.has(def.id)) continue;
    if (!(await safeIsEnabled(def))) continue;

    const schedule = await safeResolveSchedule(def);

    // Re-read this job's row right before evaluating `isRunMissed` so if
    // another tick or manual "Run now" completed it while an earlier job ran,
    // we don't execute it a second time.
    const row = await db.query.scheduledJobs.findFirst({ where: eq(scheduledJobs.id, def.id) });
    if (row?.lastStatus === "running") continue;

    const lastStarted = parseDate(row?.lastStartedAt ?? null);
    if (!lastStarted) {
      // Brand-new job with no prior run: anchor it to the first time we see it
      // so interval jobs run after one full interval and daily/weekly jobs wait
      // for their next scheduled slot instead of doing unexpected work on boot.
      const firstSeen = state.firstSeenAt.get(def.id);
      if (!firstSeen) {
        state.firstSeenAt.set(def.id, now);
        continue;
      }
      if (trigger === "catchup") continue;
      if (!isRunMissed(schedule, firstSeen, now, timeZone)) continue;
    } else if (!isRunMissed(schedule, lastStarted, now, timeZone)) {
      continue;
    }

    const outcome = await runJob(def.id, { jobs, trigger, now, timeZone });
    if (outcome.started) ranIds.push(def.id);
  }

  return ranIds;
}

/**
 * Recovers stale `running` jobs from a crash/restart, runs any missed jobs once
 * in the background, and starts the single in-process scheduler tick loop.
 */
export async function startJobRunner(pollIntervalMs = DEFAULT_POLL_INTERVAL_MS): Promise<void> {
  const state = getRunnerState();
  if (state.intervalHandle) return;
  if (state.startPromise) return state.startPromise;

  state.startPromise = (async () => {
    const now = new Date();
    for (const def of JOBS) {
      if (!state.firstSeenAt.has(def.id)) state.firstSeenAt.set(def.id, now);
    }

    const recovered = await recoverStaleRunningJobs(now);
    if (recovered > 0) {
      console.warn(`Recovered ${recovered} interrupted scheduled job(s) from previous run`);
    }

    if (state.intervalHandle) return;
    state.intervalHandle = setInterval(() => {
      tickScheduledJobs({ trigger: "schedule" }).catch((error) =>
        console.error("Scheduled job tick failed:", error),
      );
    }, pollIntervalMs);
    state.intervalHandle.unref?.();

    // Catch up any runs missed while the server was offline, once each, without
    // blocking server startup on a slow network call.
    tickScheduledJobs({ trigger: "catchup", now }).catch((error) =>
      console.error("Scheduled job catch-up failed:", error),
    );
  })().finally(() => {
    state.startPromise = null;
  });

  return state.startPromise;
}

export function stopJobRunner(): void {
  const state = getRunnerState();
  if (state.intervalHandle) {
    clearInterval(state.intervalHandle);
    state.intervalHandle = null;
  }
}

/** Clears in-memory first-seen anchors (e.g. after a full factory reset). */
export function clearJobRunnerAnchors(): void {
  getRunnerState().firstSeenAt.clear();
}

export function resetJobRunnerStateForTests(): void {
  stopJobRunner();
  const state = getRunnerState();
  state.runningJobs.clear();
  state.firstSeenAt.clear();
  state.startPromise = null;
}
