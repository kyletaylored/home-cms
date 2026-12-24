import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  familyMembers,
  notifications,
  passwordResetTokens,
  refreshTokens,
  scheduledJobs,
  SETTING_KEYS,
  users,
} from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { NOTIFICATION_RETENTION_DAYS, runCleanupJob } from "./cleanup";
import { JOBS } from "./registry";
import {
  listJobs,
  recoverStaleRunningJobs,
  resetJobRunnerStateForTests,
  runJob,
  tickScheduledJobs,
} from "./runner";
import type { JobDefinition } from "./types";

async function createTestUserAndMember() {
  const userId = randomUUID();
  const memberId = randomUUID();
  await db.insert(users).values({
    id: userId,
    name: "Job Test User",
    username: `jobs-${userId.slice(0, 8)}`,
    passwordHash: "not-a-hash",
    role: "admin",
  });
  await db.insert(familyMembers).values({
    id: memberId,
    name: "Job Test Member",
    userId,
  });
  return { userId, memberId };
}

beforeEach(async () => {
  resetJobRunnerStateForTests();
  await db.delete(scheduledJobs);
  await db.delete(notifications);
  await db.delete(passwordResetTokens);
  await db.delete(refreshTokens);
  await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "0");
});

describe("runCleanupJob", () => {
  it("deletes expired tokens and old read notifications while preserving active and unread rows", async () => {
    const { userId, memberId } = await createTestUserAndMember();
    const now = new Date("2026-07-15T12:00:00.000Z");
    const expiredIso = new Date(now.getTime() - 60_000).toISOString();
    const activeIso = new Date(now.getTime() + 60 * 60_000).toISOString();

    const oldReadIso = new Date(
      now.getTime() - (NOTIFICATION_RETENTION_DAYS + 1) * 24 * 60 * 60_000,
    ).toISOString();
    // SQLite datetime('now') format (space separator, no T/Z) should also be handled accurately.
    const oldReadSqliteFmt = new Date(
      now.getTime() - (NOTIFICATION_RETENTION_DAYS + 5) * 24 * 60 * 60_000,
    )
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    const recentReadIso = new Date(
      now.getTime() - (NOTIFICATION_RETENTION_DAYS - 1) * 24 * 60 * 60_000,
    ).toISOString();

    const expiredRefreshToken = `expired-${randomUUID()}`;
    const activeRefreshToken = `active-${randomUUID()}`;
    await db.insert(refreshTokens).values([
      { token: expiredRefreshToken, userId, expiresAt: expiredIso },
      { token: activeRefreshToken, userId, expiresAt: activeIso },
    ]);

    const expiredResetHash = `expired-reset-${randomUUID()}`;
    const activeResetHash = `active-reset-${randomUUID()}`;
    await db.insert(passwordResetTokens).values([
      { tokenHash: expiredResetHash, userId, expiresAt: expiredIso },
      { tokenHash: activeResetHash, userId, expiresAt: activeIso },
    ]);

    const oldReadId = randomUUID();
    const oldReadSqliteId = randomUUID();
    const recentReadId = randomUUID();
    const oldUnreadId = randomUUID();
    await db.insert(notifications).values([
      { id: oldReadId, memberId, type: "chore_completed", title: "Old read ISO", readAt: oldReadIso },
      { id: oldReadSqliteId, memberId, type: "chore_completed", title: "Old read SQLite", readAt: oldReadSqliteFmt },
      { id: recentReadId, memberId, type: "chore_completed", title: "Recent read", readAt: recentReadIso },
      {
        id: oldUnreadId,
        memberId,
        type: "chore_completed",
        title: "Old unread",
        readAt: null,
        createdAt: oldReadIso,
      },
    ]);

    const result = await runCleanupJob(now);
    expect(result.deletedRefreshTokens).toBe(1);
    expect(result.deletedPasswordResetTokens).toBe(1);
    expect(result.deletedNotifications).toBe(2);

    const remainingRefresh = await db.select().from(refreshTokens);
    expect(remainingRefresh.map((r) => r.token)).toEqual([activeRefreshToken]);

    const remainingResets = await db.select().from(passwordResetTokens);
    expect(remainingResets.map((r) => r.tokenHash)).toEqual([activeResetHash]);

    const remainingNotifs = await db.select().from(notifications);
    expect(remainingNotifs.map((n) => n.id).sort()).toEqual([oldUnreadId, recentReadId].sort());
  });
});

describe("job runner locking and persistence", () => {
  it("prevents overlapping runs of the same job", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const runSpy = vi.fn(async () => {
      await gate;
      return { summary: "done" };
    });

    const testJobs: JobDefinition[] = [
      {
        id: "slow-job",
        name: "Slow job",
        description: "Blocks until released",
        schedule: { kind: "interval", everyMinutes: 5 },
        run: runSpy,
      },
    ];

    const firstPromise = runJob("slow-job", { jobs: testJobs, trigger: "manual" });
    const secondOutcome = await runJob("slow-job", { jobs: testJobs, trigger: "manual" });
    expect(secondOutcome).toEqual({ started: false, reason: "already_running" });

    release();
    const firstOutcome = await firstPromise;
    expect(firstOutcome.started).toBe(true);
    if (firstOutcome.started) {
      expect(firstOutcome.job.lastStatus).toBe("success");
      expect(firstOutcome.job.lastSummary).toBe("done");
    }
    expect(runSpy).toHaveBeenCalledTimes(1);
  });

  it("refuses to start when persisted status is already running", async () => {
    await db.insert(scheduledJobs).values({
      id: "persisted-running",
      lastStatus: "running",
      lastStartedAt: "2026-07-15T12:00:00.000Z",
    });

    const runSpy = vi.fn();
    const testJobs: JobDefinition[] = [
      {
        id: "persisted-running",
        name: "Already running",
        description: "Persisted lock test",
        schedule: { kind: "interval", everyMinutes: 5 },
        run: runSpy,
      },
    ];

    const outcome = await runJob("persisted-running", { jobs: testJobs });
    expect(outcome).toEqual({ started: false, reason: "already_running" });
    expect(runSpy).not.toHaveBeenCalled();
  });

  it("records failures cleanly and clears lastError on next success", async () => {
    let shouldFail = true;
    const testJobs: JobDefinition[] = [
      {
        id: "flaky-job",
        name: "Flaky job",
        description: "Fails once then succeeds",
        schedule: { kind: "daily", hour: 3, minute: 0 },
        run: async () => {
          if (shouldFail) throw new Error("boom");
          return { summary: "recovered" };
        },
      },
    ];

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const failOutcome = await runJob("flaky-job", { jobs: testJobs });
      expect(failOutcome.started).toBe(true);
      if (failOutcome.started) {
        expect(failOutcome.job.lastStatus).toBe("failed");
        expect(failOutcome.job.lastError).toBe("boom");
        expect(failOutcome.job.lastDurationMs).toBeGreaterThanOrEqual(0);
      }

      shouldFail = false;
      const okOutcome = await runJob("flaky-job", { jobs: testJobs });
      expect(okOutcome.started).toBe(true);
      if (okOutcome.started) {
        expect(okOutcome.job.lastStatus).toBe("success");
        expect(okOutcome.job.lastError).toBeNull();
        expect(okOutcome.job.lastSummary).toBe("recovered");
      }
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("recovers stale running rows after restart", async () => {
    await db.insert(scheduledJobs).values({
      id: "stale-job",
      lastStatus: "running",
      lastStartedAt: "2026-07-15T10:00:00.000Z",
    });

    const restartTime = new Date("2026-07-15T12:00:00.000Z");
    const recovered = await recoverStaleRunningJobs(restartTime);
    expect(recovered).toBe(1);

    const row = await db.query.scheduledJobs.findFirst({ where: eq(scheduledJobs.id, "stale-job") });
    expect(row?.lastStatus).toBe("failed");
    expect(row?.lastFinishedAt).toBe(restartTime.toISOString());
    expect(row?.lastError).toContain("restarted");
  });

  it("catches up missed runs exactly once on startup instead of replaying every missed slot", async () => {
    const dailyRun = vi.fn(async () => ({ summary: "daily ok" }));
    const intervalRun = vi.fn(async () => ({ summary: "interval ok" }));

    const testJobs: JobDefinition[] = [
      {
        id: "daily-job",
        name: "Daily job",
        description: "Runs daily at 3 AM",
        schedule: { kind: "daily", hour: 3, minute: 0 },
        run: dailyRun,
      },
      {
        id: "interval-job",
        name: "Interval job",
        description: "Runs every 5 minutes",
        schedule: { kind: "interval", everyMinutes: 5 },
        run: intervalRun,
      },
    ];

    // Server was offline for 3 days (daily missed 3 slots, interval missed hundreds).
    await db.insert(scheduledJobs).values([
      {
        id: "daily-job",
        lastStatus: "success",
        lastStartedAt: "2026-07-12T03:00:05.000Z",
        lastFinishedAt: "2026-07-12T03:00:06.000Z",
      },
      {
        id: "interval-job",
        lastStatus: "success",
        lastStartedAt: "2026-07-15T09:30:00.000Z",
        lastFinishedAt: "2026-07-15T09:30:01.000Z",
      },
    ]);

    const restartAt = new Date("2026-07-15T10:00:00.000Z");
    const firstTick = await tickScheduledJobs({ jobs: testJobs, trigger: "catchup", now: restartAt });
    expect(firstTick.sort()).toEqual(["daily-job", "interval-job"]);
    expect(dailyRun).toHaveBeenCalledTimes(1);
    expect(intervalRun).toHaveBeenCalledTimes(1);

    // Subsequent tick right away must NOT replay any missed slots.
    const secondTick = await tickScheduledJobs({
      jobs: testJobs,
      trigger: "schedule",
      now: new Date("2026-07-15T10:01:00.000Z"),
    });
    expect(secondTick).toEqual([]);
    expect(dailyRun).toHaveBeenCalledTimes(1);
    expect(intervalRun).toHaveBeenCalledTimes(1);
  });

  it("anchors brand-new jobs to first seen time instead of running immediately on boot", async () => {
    const runSpy = vi.fn();
    const testJobs: JobDefinition[] = [
      {
        id: "fresh-interval",
        name: "Fresh interval",
        description: "Never ran yet",
        schedule: { kind: "interval", everyMinutes: 5 },
        run: runSpy,
      },
    ];

    const boot = new Date("2026-07-15T10:00:00.000Z");
    expect(await tickScheduledJobs({ jobs: testJobs, trigger: "catchup", now: boot })).toEqual([]);
    expect(
      await tickScheduledJobs({ jobs: testJobs, trigger: "schedule", now: new Date("2026-07-15T10:04:59.000Z") }),
    ).toEqual([]);
    expect(runSpy).not.toHaveBeenCalled();

    expect(
      await tickScheduledJobs({ jobs: testJobs, trigger: "schedule", now: new Date("2026-07-15T10:05:00.000Z") }),
    ).toEqual(["fresh-interval"]);
    expect(runSpy).toHaveBeenCalledTimes(1);
  });
});

describe("built-in registry and listJobs", () => {
  it("registers calendar-sync (every 5 minutes) and cleanup (daily) using the household timezone", async () => {
    await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "America/Chicago");
    const ids = JOBS.map((j) => j.id);
    expect(ids).toContain("calendar-sync");
    expect(ids).toContain("cleanup");

    const jobs = await listJobs({ now: new Date("2026-07-15T12:00:00.000Z") });
    const syncJob = jobs.find((j) => j.id === "calendar-sync");
    const cleanupJob = jobs.find((j) => j.id === "cleanup");

    expect(syncJob?.schedule).toEqual({ kind: "interval", everyMinutes: 5 });
    expect(syncJob?.scheduleLabel).toBe("Every 5 minutes");
    expect(syncJob?.timeZone).toBe("America/Chicago");

    expect(cleanupJob?.schedule).toEqual({ kind: "daily", hour: 3, minute: 0 });
    expect(cleanupJob?.timeZone).toBe("America/Chicago");
    // Next 03:00 CDT after 2026-07-15T12:00Z (07:00 CDT) is 2026-07-16T08:00:00.000Z.
    expect(cleanupJob?.nextRunAt).toBe("2026-07-16T08:00:00.000Z");
  });

  it("runs calendar-sync through the runner and persists skipped state when disabled", async () => {
    const outcome = await runJob("calendar-sync", { trigger: "manual" });
    expect(outcome.started).toBe(true);
    if (outcome.started) {
      expect(outcome.job.lastStatus).toBe("success");
      expect(outcome.job.lastSummary).toBe("Skipped (disabled)");
    }

    const row = await db.query.scheduledJobs.findFirst({ where: eq(scheduledJobs.id, "calendar-sync") });
    expect(row?.lastStatus).toBe("success");
    expect(row?.lastSummary).toBe("Skipped (disabled)");
  });
});
