import { randomUUID } from "node:crypto";
import { eq, and, gt } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  googleCalendarSyncState,
  calendarSyncConflicts,
  SETTING_KEYS,
  type CalendarEvent,
} from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { getAccessTokenForUser } from "@/lib/calendar/sync";
import { materializeCalendarEvents } from "@/lib/calendar/materialize";
import {
  listEvents,
  insertEvent,
  updateEvent,
  deleteEvent,
  GoogleSyncTokenExpiredError,
  type GoogleEvent,
} from "@/lib/calendar/googleCalendarApi";

const WINDOW_DAYS = 60;

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Whoever linked Google Calendar first is the household's sync owner (the
// plan's explicit call — no separate settings UI for this in v1). "First"
// is approximated by earliest users.createdAt among linked accounts, since
// there's no separate "linked at" timestamp.
async function getSyncOwnerId(): Promise<string | null> {
  const linkedUsers = await db.query.users.findMany({
    where: (u, { isNotNull }) => isNotNull(u.googleRefreshToken),
    orderBy: (u, { asc }) => asc(u.createdAt),
  });
  return linkedUsers[0]?.id ?? null;
}

async function getOrCreateSyncState(ownerUserId: string, calendarId: string) {
  const existing = await db.query.googleCalendarSyncState.findFirst({
    where: and(
      eq(googleCalendarSyncState.ownerUserId, ownerUserId),
      eq(googleCalendarSyncState.googleCalendarId, calendarId),
    ),
  });
  if (existing) return existing;

  const created = {
    id: randomUUID(),
    ownerUserId,
    googleCalendarId: calendarId,
    syncToken: null as string | null,
    lastPolledAt: null as string | null,
    lastFullSyncAt: null as string | null,
  };
  await db.insert(googleCalendarSyncState).values(created);
  return created;
}

// calendarEvents.updatedAt has a DB-side default but is nullable at the
// type level (no application-side default) — treat a null as "never
// updated" for comparison purposes.
function updatedAtOf(event: { updatedAt: string | null }): string {
  return event.updatedAt ?? "";
}

function parseGoogleTime(event: GoogleEvent): { start: string; end: string } | null {
  const start = event.start?.dateTime ?? event.start?.date;
  const end = event.end?.dateTime ?? event.end?.date;
  if (!start || !end) return null;
  return { start, end };
}

async function recordConflict(calendarEventId: string, keptSide: "local" | "google", losing: { title: string; startAt: string; endAt: string }) {
  await db.insert(calendarSyncConflicts).values({
    id: randomUUID(),
    calendarEventId,
    keptSide,
    discardedSnapshot: JSON.stringify(losing),
  });
}

// Applies one page of Google's changes to the local calendar_events table.
// Returns the set of local ids it touched, so the push step doesn't
// immediately re-push what pull just wrote.
async function applyPulledEvents(
  events: GoogleEvent[],
  lastPolledAt: string | null,
): Promise<Set<string>> {
  const touched = new Set<string>();

  for (const gEvent of events) {
    const existing = await db.query.calendarEvents.findFirst({
      where: eq(calendarEvents.googleEventId, gEvent.id),
    });

    if (gEvent.status === "cancelled") {
      if (!existing) continue; // never knew about it, nothing to remove
      const localChangedSincePoll = lastPolledAt ? updatedAtOf(existing) > lastPolledAt : false;
      if (localChangedSincePoll) {
        // Conflict: Google says cancelled, but it was edited locally since
        // the last poll — local wins (an edit is a stronger signal of
        // intent than a cancellation racing it).
        await recordConflict(existing.id, "local", {
          title: existing.title,
          startAt: existing.startAt,
          endAt: existing.endAt,
        });
      } else {
        await db
          .update(calendarEvents)
          .set({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
          .where(eq(calendarEvents.id, existing.id));
      }
      touched.add(existing.id);
      continue;
    }

    const times = parseGoogleTime(gEvent);
    if (!times) continue;

    if (!existing) {
      const id = randomUUID();
      await db.insert(calendarEvents).values({
        id,
        title: gEvent.summary ?? "(untitled)",
        description: gEvent.description ?? null,
        location: gEvent.location ?? null,
        startAt: times.start,
        endAt: times.end,
        allDay: gEvent.start?.date ? 1 : 0,
        sourceType: null,
        sourceId: null,
        googleEventId: gEvent.id,
        googleUpdatedAt: gEvent.updated ?? null,
      });
      touched.add(id);
      continue;
    }

    const localChangedSincePoll = lastPolledAt ? updatedAtOf(existing) > lastPolledAt : false;
    const remoteChangedSinceLastKnown =
      !existing.googleUpdatedAt || (gEvent.updated ?? "") > existing.googleUpdatedAt;

    if (localChangedSincePoll && remoteChangedSinceLastKnown) {
      // Both sides changed since the last poll — last-write-wins by
      // timestamp. A full field-merge or manual-resolution UI is
      // meaningfully bigger scope than v1 needs (see the plan).
      const localIsNewer = !gEvent.updated || updatedAtOf(existing) > gEvent.updated;
      if (localIsNewer) {
        await recordConflict(existing.id, "local", {
          title: gEvent.summary ?? "",
          startAt: times.start,
          endAt: times.end,
        });
        // Local wins — don't overwrite; push step will send it up next.
      } else {
        await recordConflict(existing.id, "google", {
          title: existing.title,
          startAt: existing.startAt,
          endAt: existing.endAt,
        });
        await db
          .update(calendarEvents)
          .set({
            title: gEvent.summary ?? existing.title,
            description: gEvent.description ?? null,
            location: gEvent.location ?? null,
            startAt: times.start,
            endAt: times.end,
            googleUpdatedAt: gEvent.updated ?? null,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(calendarEvents.id, existing.id));
      }
      touched.add(existing.id);
    } else if (remoteChangedSinceLastKnown && !localChangedSincePoll) {
      await db
        .update(calendarEvents)
        .set({
          title: gEvent.summary ?? existing.title,
          description: gEvent.description ?? null,
          location: gEvent.location ?? null,
          startAt: times.start,
          endAt: times.end,
          googleUpdatedAt: gEvent.updated ?? null,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(calendarEvents.id, existing.id));
      touched.add(existing.id);
    }
    // else: only local changed (or nothing changed) — push step handles it.
  }

  return touched;
}

async function pullFromGoogle(
  accessToken: string,
  calendarId: string,
  state: { syncToken: string | null; lastPolledAt: string | null },
): Promise<{ nextSyncToken: string | null; lastFullSyncAt: string | null; touched: Set<string> }> {
  const today = new Date().toISOString().slice(0, 10);
  const windowEnd = addDays(today, WINDOW_DAYS);
  let touched = new Set<string>();
  let syncToken = state.syncToken;
  let lastFullSyncAt: string | null = null;
  let pageToken: string | undefined;
  let finalSyncToken: string | undefined;

  try {
    do {
      const page = await listEvents(accessToken, calendarId, {
        syncToken: syncToken ?? undefined,
        timeMin: syncToken ? undefined : `${today}T00:00:00Z`,
        timeMax: syncToken ? undefined : `${windowEnd}T23:59:59Z`,
        pageToken,
      });
      const pageTouched = await applyPulledEvents(page.items, state.lastPolledAt);
      pageTouched.forEach((id) => touched.add(id));
      pageToken = page.nextPageToken;
      if (page.nextSyncToken) finalSyncToken = page.nextSyncToken;
    } while (pageToken);
  } catch (e) {
    if (e instanceof GoogleSyncTokenExpiredError) {
      // Full resync over the same window, syncToken cleared.
      syncToken = null;
      pageToken = undefined;
      touched = new Set();
      do {
        const page = await listEvents(accessToken, calendarId, {
          timeMin: `${today}T00:00:00Z`,
          timeMax: `${windowEnd}T23:59:59Z`,
          pageToken,
        });
        const pageTouched = await applyPulledEvents(page.items, null);
        pageTouched.forEach((id) => touched.add(id));
        pageToken = page.nextPageToken;
        if (page.nextSyncToken) finalSyncToken = page.nextSyncToken;
      } while (pageToken);
      lastFullSyncAt = new Date().toISOString();
    } else {
      throw e;
    }
  }

  return { nextSyncToken: finalSyncToken ?? null, lastFullSyncAt, touched };
}

async function pushToGoogle(
  accessToken: string,
  calendarId: string,
  timeZone: string,
  lastPolledAt: string | null,
  skipIds: Set<string>,
): Promise<{ pushed: number }> {
  const candidates: CalendarEvent[] = lastPolledAt
    ? await db.select().from(calendarEvents).where(gt(calendarEvents.updatedAt, lastPolledAt))
    : await db.select().from(calendarEvents);

  let pushed = 0;
  for (const event of candidates) {
    if (skipIds.has(event.id)) continue;

    if (event.deletedAt) {
      if (event.googleEventId) {
        await deleteEvent(accessToken, calendarId, event.googleEventId);
        pushed++;
      }
      continue;
    }

    if (!event.googleEventId) {
      const created = await insertEvent(accessToken, calendarId, {
        summary: event.title,
        description: event.description,
        location: event.location,
        startAt: event.startAt,
        endAt: event.endAt,
        allDay: event.allDay,
        timeZone,
      });
      await db
        .update(calendarEvents)
        .set({ googleEventId: created.id, googleUpdatedAt: created.updated ?? null })
        .where(eq(calendarEvents.id, event.id));
      pushed++;
    } else {
      const updated = await updateEvent(accessToken, calendarId, event.googleEventId, {
        summary: event.title,
        description: event.description,
        location: event.location,
        startAt: event.startAt,
        endAt: event.endAt,
        allDay: event.allDay,
        timeZone,
      });
      await db
        .update(calendarEvents)
        .set({ googleUpdatedAt: updated.updated ?? null })
        .where(eq(calendarEvents.id, event.id));
      pushed++;
    }
  }
  return { pushed };
}

export async function runSyncCycle(): Promise<{ ran: boolean; reason?: string }> {
  const enabled = await getSetting(SETTING_KEYS.GCAL_ENABLED);
  if (enabled !== "1") return { ran: false, reason: "disabled" };

  const ownerId = await getSyncOwnerId();
  if (!ownerId) return { ran: false, reason: "no linked Google account" };

  const calendarId = (await getSetting(SETTING_KEYS.GCAL_CALENDAR_ID)) ?? "primary";
  const timeZone = (await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE)) ?? "UTC";

  await materializeCalendarEvents(WINDOW_DAYS);

  const state = await getOrCreateSyncState(ownerId, calendarId);
  const accessToken = await getAccessTokenForUser(ownerId);

  const { nextSyncToken, lastFullSyncAt, touched } = await pullFromGoogle(accessToken, calendarId, {
    syncToken: state.syncToken,
    lastPolledAt: state.lastPolledAt,
  });

  const { pushed } = await pushToGoogle(accessToken, calendarId, timeZone, state.lastPolledAt, touched);

  await db
    .update(googleCalendarSyncState)
    .set({
      syncToken: nextSyncToken,
      lastPolledAt: new Date().toISOString(),
      lastFullSyncAt: lastFullSyncAt ?? state.lastFullSyncAt,
    })
    .where(eq(googleCalendarSyncState.id, state.id));

  return { ran: true, reason: `pulled ${touched.size}, pushed ${pushed}` };
}

let intervalHandle: ReturnType<typeof setInterval> | null = null;

// Started once from src/app/startup.ts, the same place migrations/seeding
// already run once per server process — reuses the existing
// single-long-running-process assumption (see the plan: a DB advisory lock
// would be needed for a multi-replica deployment, not a v1 concern).
export function startSyncTimer(intervalMs = 5 * 60_000) {
  if (intervalHandle) return;
  intervalHandle = setInterval(() => {
    runSyncCycle().catch((e) => console.error("Calendar sync cycle failed:", e));
  }, intervalMs);
}

export function stopSyncTimer() {
  if (intervalHandle) clearInterval(intervalHandle);
  intervalHandle = null;
}
