import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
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
import { getCalendarSyncStatus, sanitizeCalendarSyncError } from "./syncStatus";

beforeEach(async () => {
  await db.delete(calendarSyncConflicts);
  await db.delete(calendarEvents);
  await db.delete(googleCalendarSyncState);
  await db.delete(scheduledJobs);
  await db.delete(users);
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "1");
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
    expect(result.message).toBe("Google Calendar sync failed. Try again in a moment.");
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
    await db.insert(users).values({
      id: randomUUID(),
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
      lastError: "CALENDAR_ERROR: Failed to refresh Google access token Bearer ya29.leak",
    });

    const status = await getCalendarSyncStatus();
    expect(status.status).toBe("error");
    expect(status.error?.code).toBe("auth_expired");
    expect(status.error?.needsReconnect).toBe(true);
    expect(status.error?.message).not.toContain("ya29.leak");
    expect(status.error?.message).not.toContain("secret-refresh-token");
    expect(status.lastAttemptAt).toBe("2026-12-26T02:00:05.000Z");
  });

  it("reports conflict status with event titles and parsed snapshots", async () => {
    const eventId = randomUUID();
    await db.insert(users).values({
      id: randomUUID(),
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

    const status = await getCalendarSyncStatus();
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
    const userId = randomUUID();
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
});
