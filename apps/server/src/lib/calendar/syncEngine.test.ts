import { randomUUID } from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, calendarEvents, calendarSyncConflicts, googleCalendarSyncState, tasks, SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";

vi.mock("@/lib/calendar/sync", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/calendar/sync")>();
  return { ...actual, getAccessTokenForUser: vi.fn().mockResolvedValue("fake-access-token") };
});

const listEventsMock = vi.fn();
const insertEventMock = vi.fn();
const updateEventMock = vi.fn();
const deleteEventMock = vi.fn();

vi.mock("@/lib/calendar/googleCalendarApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/calendar/googleCalendarApi")>();
  return {
    ...actual,
    listEvents: (...args: unknown[]) => listEventsMock(...args),
    insertEvent: (...args: unknown[]) => insertEventMock(...args),
    getEvent: async (_token: string, _calendar: string, id: string) => ({ id, status: "confirmed" }),
    findEventsByHomeCmsId: async () => [],
    updateEvent: (...args: unknown[]) => updateEventMock(...args),
    deleteEvent: (...args: unknown[]) => deleteEventMock(...args),
  };
});

const { runSyncCycle } = await import("@/lib/calendar/syncEngine");

async function linkGoogleUser(): Promise<string> {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: "Linked User",
    username: `linked-${id.slice(0, 8)}`,
    passwordHash: "x",
    role: "admin",
    googleRefreshToken: "fake-refresh-token",
  });
  await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, id);
  return id;
}

beforeEach(async () => {
  vi.clearAllMocks();
  // The test DB is shared by every test in this file (src/test/setup.ts).
  await db.delete(calendarSyncConflicts);
  await db.delete(calendarEvents);
  await db.delete(googleCalendarSyncState);
  await db.delete(tasks);
  await db.delete(users);
  listEventsMock.mockResolvedValue({ items: [], nextSyncToken: "token-1" });
  insertEventMock.mockResolvedValue({ id: "g-new", updated: "2026-01-01T00:00:00.000Z" });
  updateEventMock.mockResolvedValue({ id: "g-existing", updated: "2026-01-02T00:00:00.000Z" });
  deleteEventMock.mockResolvedValue(undefined);
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "1");
  await setSetting(SETTING_KEYS.GCAL_SYNC_CALENDAR_ID, "primary");
  await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, "");
});

const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);

describe("runSyncCycle — gating", () => {
  it("no-ops when GCAL_ENABLED is not '1'", async () => {
    await setSetting(SETTING_KEYS.GCAL_ENABLED, "0");
    const result = await runSyncCycle();
    expect(result).toEqual({ ran: false, reason: "disabled" });
    expect(listEventsMock).not.toHaveBeenCalled();
  });

  it("no-ops when no user has linked a Google account", async () => {
    const result = await runSyncCycle();
    expect(result).toEqual({ ran: false, reason: "no linked Google account" });
    expect(listEventsMock).not.toHaveBeenCalled();
  });
});

describe("runSyncCycle — pull", () => {
  it("creates a standalone local event for a new Google event with no local match", async () => {
    await linkGoogleUser();
    listEventsMock.mockResolvedValueOnce({
      items: [
        {
          id: "g-1",
          status: "confirmed",
          summary: "Soccer practice",
          start: { dateTime: `${soon}T16:00:00Z` },
          end: { dateTime: `${soon}T17:00:00Z` },
          updated: "2026-07-10T00:00:00.000Z",
        },
      ],
      nextSyncToken: "token-2",
    });

    await runSyncCycle();

    const created = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.googleEventId, "g-1") });
    expect(created).toBeDefined();
    expect(created?.title).toBe("Soccer practice");
    expect(created?.sourceType).toBeNull();
  });

  it("soft-deletes a local event when Google reports it cancelled and it wasn't locally edited since the last poll", async () => {
    const ownerId = await linkGoogleUser();
    const eventId = randomUUID();
    await db.insert(calendarEvents).values({
      id: eventId,
      title: "Old event",
      startAt: "2026-07-15T16:00:00",
      endAt: "2026-07-15T17:00:00",
      googleEventId: "g-cancelled",
      googleSnapshot: JSON.stringify(["Old event", null, null, "2026-07-15T16:00:00", "2026-07-15T17:00:00"]),
      googleUpdatedAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z",
    });
    // Seed a sync_state row with lastPolledAt AFTER the event's updatedAt,
    // so it reads as "not changed locally since last poll."
    await db.insert(googleCalendarSyncState).values({
      id: randomUUID(),
      ownerUserId: ownerId,
      googleCalendarId: "primary",
      syncToken: "token-0",
      lastPolledAt: "2026-07-05T00:00:00.000Z",
    });
    listEventsMock.mockResolvedValueOnce({
      items: [{ id: "g-cancelled", status: "cancelled" }],
      nextSyncToken: "token-3",
    });

    await runSyncCycle();

    const updated = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, eventId) });
    expect(updated?.deletedAt).not.toBeNull();
  });

  it("keeps the local edit and logs a conflict when Google reports cancelled but the event was edited locally after the last poll", async () => {
    const ownerId = await linkGoogleUser();
    const eventId = randomUUID();
    const now = new Date().toISOString();
    await db.insert(calendarEvents).values({
      id: eventId,
      title: "Edited locally",
      startAt: "2026-07-15T16:00:00",
      endAt: "2026-07-15T17:00:00",
      googleEventId: "g-conflict",
      googleUpdatedAt: "2026-07-01T00:00:00.000Z",
      updatedAt: now, // edited "now" — after lastPolledAt below
    });
    await db.insert(googleCalendarSyncState).values({
      id: randomUUID(),
      ownerUserId: ownerId,
      googleCalendarId: "primary",
      syncToken: "token-0",
      lastPolledAt: "2020-01-01T00:00:00.000Z", // long before the local edit
    });
    listEventsMock.mockResolvedValueOnce({
      items: [{ id: "g-conflict", status: "cancelled" }],
      nextSyncToken: "token-4",
    });

    await runSyncCycle();

    const stillThere = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, eventId) });
    expect(stillThere?.deletedAt).toBeNull();
    const conflicts = await db.select().from(calendarSyncConflicts).where(eq(calendarSyncConflicts.calendarEventId, eventId));
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].keptSide).toBe("local");
  });

  it("triggers a full resync when the sync token has expired (410)", async () => {
    const ownerId = await linkGoogleUser();
    await db.insert(googleCalendarSyncState).values({
      id: randomUUID(),
      ownerUserId: ownerId,
      googleCalendarId: "primary",
      syncToken: "stale-token",
      lastPolledAt: "2026-07-01T00:00:00.000Z",
    });
    const { GoogleSyncTokenExpiredError } = await import("@/lib/calendar/googleCalendarApi");
    listEventsMock
      .mockRejectedValueOnce(new GoogleSyncTokenExpiredError())
      .mockResolvedValueOnce({ items: [], nextSyncToken: "fresh-token" });

    const result = await runSyncCycle();

    expect(result.ran).toBe(true);
    // Second call should be a full sync (no syncToken param) — verify the
    // second listEvents call didn't receive the stale token.
    const secondCallArgs = listEventsMock.mock.calls[1];
    expect(secondCallArgs[2].syncToken).toBeUndefined();

    const state = await db.query.googleCalendarSyncState.findFirst({
      where: eq(googleCalendarSyncState.ownerUserId, ownerId),
    });
    expect(state?.syncToken).toBe("fresh-token");
    expect(state?.lastFullSyncAt).not.toBeNull();
  });
});

describe("runSyncCycle — push", () => {
  it("inserts a new Google event for a local event with no googleEventId", async () => {
    await linkGoogleUser();
    const eventId = randomUUID();
    await db.insert(calendarEvents).values({
      id: eventId,
      title: "Birthday party",
      startAt: `${soon}T14:00:00`,
      endAt: `${soon}T16:00:00`,
    });

    await runSyncCycle();

    expect(insertEventMock).toHaveBeenCalledWith(
      "fake-access-token",
      "primary",
      expect.objectContaining({ summary: "Birthday party" }),
    );
    const updated = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, eventId) });
    expect(updated?.googleEventId).toBe("g-new");
  });

  it("deletes the Google event for a soft-deleted local event that has one", async () => {
    await linkGoogleUser();
    const eventId = randomUUID();
    await db.insert(calendarEvents).values({
      id: eventId,
      title: "Cancelled locally",
      startAt: `${soon}T14:00:00`,
      endAt: `${soon}T16:00:00`,
      googleEventId: "g-to-delete",
      deletedAt: new Date().toISOString(),
    });

    await runSyncCycle();

    expect(deleteEventMock).toHaveBeenCalledWith("fake-access-token", "primary", "g-to-delete");
  });
});

describe("runSyncCycle — materialize", () => {
  it("creates a calendar_events projection for a task due within the sync window", async () => {
    await linkGoogleUser();
    const taskId = randomUUID();
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 3);
    await db.insert(tasks).values({
      id: taskId,
      title: "Pick up dry cleaning",
      dueAt: dueDate.toISOString().slice(0, 19),
    });

    await runSyncCycle();

    const projection = await db.query.calendarEvents.findFirst({
      where: eq(calendarEvents.sourceId, taskId),
    });
    expect(projection).toBeDefined();
    expect(projection?.sourceType).toBe("task");
    expect(projection?.title).toBe("Pick up dry cleaning");
  });
});
