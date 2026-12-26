import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  calendarSyncConflicts,
  googleCalendarSyncState,
  scheduledJobs,
  SETTING_KEYS,
  users,
} from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { resetJobRunnerStateForTests, runJob } from "@/lib/jobs/runner";
import { sanitizeCalendarSyncError } from "./syncError";
import { getCalendarSyncStatus } from "./syncStatus";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetJobRunnerStateForTests();
});

const OWNER_ID = randomUUID();

beforeEach(async () => {
  await db.delete(calendarSyncConflicts);
  await db.delete(calendarEvents);
  await db.delete(googleCalendarSyncState);
  await db.delete(scheduledJobs);
  await db.delete(users);
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "1");
  await setSetting(SETTING_KEYS.GCAL_SYNC_CALENDAR_ID, "primary");
  await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, "");
});

describe("sanitizeCalendarSyncError", () => {
  it("maps unlinked account errors to reconnect-required safe copy", () => {
    const result = sanitizeCalendarSyncError(new Error("CALENDAR_ERROR: Google account not linked"));
    expect(result.code).toBe("not_linked");
    expect(result.needsReconnect).toBe(true);
    expect(result.message).toContain("not connected");
  });

  it("maps token refresh / expired auth errors to reconnect-required safe copy without leaking secrets", () => {
    const result = sanitizeCalendarSyncError(
      new Error(
        "CALENDAR_ERROR: Failed to refresh Google access token: invalid_grant refresh_token=1//0gSECRET Bearer ya29.SUPERSECRET",
      ),
    );
    expect(result.code).toBe("auth_expired");
    expect(result.needsReconnect).toBe(true);
    expect(result.message).not.toContain("1//0gSECRET");
    expect(result.message).not.toContain("ya29.SUPERSECRET");
    expect(result.message).not.toContain("Bearer");
  });

  it("maps missing OAuth configuration without asking to reconnect", () => {
    const result = sanitizeCalendarSyncError(new Error("CALENDAR_ERROR: Google OAuth is not configured"));
    expect(result.code).toBe("not_configured");
    expect(result.needsReconnect).toBe(false);
  });

  it("asks to reconnect only when that would help", () => {
    const refresh = (detail: string) =>
      sanitizeCalendarSyncError(new Error(`CALENDAR_ERROR: Failed to refresh Google access token (${detail})`)).code;
    expect(refresh("400 invalid_grant")).toBe("auth_expired");
    expect(refresh("401 invalid_client")).toBe("not_configured");
    expect(refresh("503")).toBe("api_error");
    expect(refresh("429")).toBe("rate_limited");

    const list = (detail: string) => sanitizeCalendarSyncError(`Google list events failed (${detail})`).code;
    expect(list("403 insufficientPermissions")).toBe("auth_expired");
    expect(list("403 rateLimitExceeded")).toBe("rate_limited");
    expect(list("403")).toBe("api_error");
  });

  it("maps rate-limit errors cleanly", () => {
    const result = sanitizeCalendarSyncError(new Error("Google list events failed (429): quota exceeded"));
    expect(result.code).toBe("rate_limited");
    expect(result.needsReconnect).toBe(false);
  });

  it("maps upstream API errors cleanly without exposing raw status blobs", () => {
    const result = sanitizeCalendarSyncError(
      new Error("CALENDAR_ERROR: Google insert event failed (503) at https://www.googleapis.com/calendar/v3/calendars/secret"),
    );
    expect(result.code).toBe("api_error");
    expect(result.needsReconnect).toBe(false);
    expect(result.message).not.toContain("googleapis.com");
    expect(result.message).not.toContain("secret");
  });

  it("strips stack traces and tokens from unknown errors", () => {
    const err = new Error("BOOM access_token=ya29.xyz\n    at foo (/app/secret.ts:12:4)");
    const result = sanitizeCalendarSyncError(err);
    expect(result.code).toBe("unknown");
    expect(result.needsReconnect).toBe(false);
    expect(result.message).toBe("Google Calendar sync failed. Try again in a few minutes.");
    expect(result.message).not.toContain("ya29.xyz");
    expect(result.message).not.toContain("/app/secret.ts");
  });
});

describe("getCalendarSyncStatus", () => {
  it("reports disabled when GCAL_ENABLED is not '1'", async () => {
    await setSetting(SETTING_KEYS.GCAL_ENABLED, "0");
    const status = await getCalendarSyncStatus();
    expect(status.enabled).toBe(false);
    expect(status.status).toBe("disabled");
    expect(status.error).toBeNull();
  });

  it("reports disconnected when enabled but no user has a refresh token", async () => {
    const status = await getCalendarSyncStatus();
    expect(status.enabled).toBe(true);
    expect(status.connected).toBe(false);
    expect(status.status).toBe("disconnected");
  });

  it("reports sanitized error when the calendar-sync scheduled job failed", async () => {
    await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, OWNER_ID);
    await db.insert(users).values({
      id: OWNER_ID,
      name: "Admin",
      username: `admin-${randomUUID().slice(0, 6)}`,
      passwordHash: "x",
      role: "admin",
      googleRefreshToken: "secret-refresh-token",
    });
    await db.insert(scheduledJobs).values({
      id: "calendar-sync",
      lastStatus: "failed",
      lastStartedAt: "2026-12-26T02:00:00.000Z",
      lastFinishedAt: "2026-12-26T02:00:05.000Z",
      lastError: "CALENDAR_ERROR: Failed to refresh Google access token (400 invalid_grant) Bearer ya29.leak",
    });

    const status = await getCalendarSyncStatus();
    expect(status.status).toBe("error");
    expect(status.error?.code).toBe("auth_expired");
    expect(status.error?.needsReconnect).toBe(true);
    expect(status.error?.message).not.toContain("ya29.leak");
    expect(status.error?.message).not.toContain("secret-refresh-token");
    expect(status.lastAttemptAt).toBe("2026-12-26T02:00:05.000Z");
  });

  it("shows a sync that Google really refused, and says when one is running", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "invalid_grant", error_description: "leaky detail" }, { status: 400 })),
    );
    await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, OWNER_ID);
    await db.insert(users).values({
      id: OWNER_ID,
      name: "Admin",
      username: `admin-${randomUUID().slice(0, 6)}`,
      passwordHash: "x",
      role: "admin",
      googleRefreshToken: "refresh-tok",
    });

    await runJob("calendar-sync");
    const status = await getCalendarSyncStatus();
    expect(status).toMatchObject({ status: "error", running: false, error: { code: "auth_expired" } });
    expect(JSON.stringify(status)).not.toContain("leaky detail");

    await db.update(scheduledJobs).set({ lastStatus: "running", lastError: null });
    expect((await getCalendarSyncStatus()).running).toBe(true);
  });

  it("reports conflict status with event titles and parsed snapshots", async () => {
    const eventId = randomUUID();
    await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, OWNER_ID);
    await db.insert(users).values({
      id: OWNER_ID,
      name: "Admin",
      username: `admin-${randomUUID().slice(0, 6)}`,
      passwordHash: "x",
      role: "admin",
      googleRefreshToken: "refresh-tok",
    });
    await db.insert(calendarEvents).values({
      id: eventId,
      title: "Soccer practice",
      startAt: "2026-12-27T16:00:00",
      endAt: "2026-12-27T17:00:00",
    });
    await db.insert(calendarSyncConflicts).values({
      id: randomUUID(),
      calendarEventId: eventId,
      keptSide: "local",
      discardedSnapshot: JSON.stringify({
        title: "Soccer (cancelled)",
        startAt: "2026-12-27T16:00:00",
        endAt: "2026-12-27T17:00:00",
      }),
      resolvedAt: "2026-12-26T02:10:00.000Z",
    });

    const status = await getCalendarSyncStatus(new Date("2026-12-26T12:00:00.000Z"));
    expect(status.status).toBe("conflict");
    expect(status.conflictCount).toBe(1);
    expect(status.conflicts[0]).toMatchObject({
      calendarEventId: eventId,
      eventTitle: "Soccer practice",
      keptSide: "local",
      discardedSnapshot: {
        title: "Soccer (cancelled)",
      },
    });
  });

  it("reports ok when enabled, connected, and last poll succeeded without conflicts", async () => {
    const userId = OWNER_ID;
    await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, OWNER_ID);
    await db.insert(users).values({
      id: userId,
      name: "Admin",
      username: `admin-${randomUUID().slice(0, 6)}`,
      passwordHash: "x",
      role: "admin",
      googleRefreshToken: "refresh-tok",
    });
    await db.insert(googleCalendarSyncState).values({
      id: randomUUID(),
      ownerUserId: userId,
      googleCalendarId: "primary",
      lastPolledAt: "2026-12-26T02:15:00.000Z",
    });

    const status = await getCalendarSyncStatus();
    expect(status.status).toBe("ok");
    expect(status.error).toBeNull();
    expect(status.conflictCount).toBe(0);
    expect(status.lastSyncedAt).toBe("2026-12-26T02:15:00.000Z");
  });

  it("stops reporting conflicts after a week, and those of deleted events", async () => {
    await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, OWNER_ID);
    await db.insert(users).values({
      id: OWNER_ID,
      name: "Admin",
      username: `admin-${randomUUID().slice(0, 6)}`,
      passwordHash: "x",
      role: "admin",
      googleRefreshToken: "refresh-tok",
    });
    const kept = randomUUID();
    const removed = randomUUID();
    const times = { startAt: "2026-12-27T16:00:00", endAt: "2026-12-27T17:00:00" };
    await db.insert(calendarEvents).values([
      { id: kept, title: "Soccer practice", ...times },
      { id: removed, title: "Old party", ...times, deletedAt: "2026-12-25T00:00:00.000Z" },
    ]);
    const conflict = { keptSide: "local", discardedSnapshot: "{}" };
    await db.insert(calendarSyncConflicts).values([
      // SQLite's own datetime('now') format, which is what the sync engine really writes.
      { id: "recent", calendarEventId: kept, resolvedAt: "2026-12-20 12:30:00", ...conflict },
      { id: "same-again", calendarEventId: kept, resolvedAt: "2026-12-20 12:25:00", ...conflict },
      { id: "old", calendarEventId: kept, resolvedAt: "2026-12-18 12:00:00", ...conflict },
      { id: "deleted-event", calendarEventId: removed, resolvedAt: "2026-12-25 12:00:00", ...conflict },
    ]);

    const status = await getCalendarSyncStatus(new Date("2026-12-26T12:00:00.000Z"));
    expect(status.conflictCount).toBe(1);
    expect(status.conflicts).toHaveLength(1);
    expect(status.conflicts[0]).toMatchObject({ id: "recent", resolvedAt: "2026-12-20T12:30:00Z" });

    const later = await getCalendarSyncStatus(new Date("2026-12-28T12:00:00.000Z"));
    expect(later.status).not.toBe("conflict");
    expect(later.conflictCount).toBe(0);
  });
});
