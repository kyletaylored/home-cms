import { randomUUID } from "node:crypto";
import { eq, and, or, isNull, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  googleCalendarSyncState,
  calendarSyncConflicts,
  mealPlanEntries,
  settings as settingsTable,
  tasks,
  SETTING_KEYS,
  type CalendarEvent,
} from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { todayInZone } from "@/lib/date";
import { isValidTimeZone } from "@/lib/timezone";
import { getAccessTokenForUser } from "@/lib/calendar/sync";
import { addDays, dateOnly } from "@/lib/calendar/dateRange";
import { getCalendarSyncSettings } from "@/lib/calendar/syncSettings";
import { materializeCalendarEvents } from "@/lib/calendar/materialize";
import { toIsoUtc } from "@/lib/calendar/wallTime";
import {
  contentFromGoogle,
  homeCmsId,
  moveSnapshotToZone,
  moveToZone,
  snapshotOf,
  type EventContent,
} from "@/lib/calendar/eventContent";
import {
  listEvents,
  getEvent,
  insertEvent,
  updateEvent,
  deleteEvent,
  GoogleApiError,
  GoogleSyncTokenExpiredError,
  type GoogleEvent,
} from "@/lib/calendar/googleCalendarApi";

/*
 * How two-way sync decides what to do:
 *  - `google_snapshot` holds the version both sides last agreed on. A side that differs from it has changed. Nothing is
 *    decided by when the last sync ran, so a sync that stops halfway loses nothing: the next one sees the same differences.
 *  - Every event we send carries its Home CMS id, so an event we made is recognised even if we never heard back.
 *  - `google_event_id` on a deleted row means Google still has to be told.
 */

export const WINDOW_DAYS = 60;

/**
 * Google only reports what changed, so an event that was too far away at the last full read would never arrive on its
 * own. Reading the whole window again once a day picks it up.
 */
const FULL_SYNC_EVERY_MS = 24 * 60 * 60 * 1000;

interface SyncContext {
  accessToken: string;
  calendarId: string;
  timeZone: string;
  today: string;
  windowEnd: string;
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

/**
 * Times are kept as the household's wall-clock time. When its time zone changes, events made in Google are the same
 * moment on another clock. Events made here keep the time someone typed, and are sent to Google again.
 */
async function followTimeZone(timeZone: string): Promise<void> {
  const last = await getSetting(SETTING_KEYS.GCAL_SYNC_TIME_ZONE);
  if (last === timeZone) return;
  if (last && isValidTimeZone(last)) {
    const rows = await db.select().from(calendarEvents).where(isNotNull(calendarEvents.googleSnapshot));
    db.transaction((tx) => {
      for (const row of rows) {
        const moved =
          row.fromGoogle && !row.allDay
            ? { startAt: moveToZone(row.startAt, last, timeZone), endAt: moveToZone(row.endAt, last, timeZone) }
            : {};
        tx.update(calendarEvents)
          .set({ ...moved, googleSnapshot: moveSnapshotToZone(row.googleSnapshot!, last, timeZone) })
          .where(eq(calendarEvents.id, row.id))
          .run();
      }
      // In the same transaction: moving the events twice would be wrong.
      tx.update(settingsTable).set({ value: timeZone }).where(eq(settingsTable.key, SETTING_KEYS.GCAL_SYNC_TIME_ZONE)).run();
    });
    return;
  }
  await setSetting(SETTING_KEYS.GCAL_SYNC_TIME_ZONE, timeZone);
}

function changedHere(event: CalendarEvent, timeZone: string): boolean {
  return snapshotOf(event, timeZone) !== event.googleSnapshot;
}

async function recordConflict(calendarEventId: string, keptSide: "local" | "google", losing: EventContent) {
  await db.insert(calendarSyncConflicts).values({
    id: randomUUID(),
    calendarEventId,
    keptSide,
    discardedSnapshot: JSON.stringify({ title: losing.title, startAt: losing.startAt, endAt: losing.endAt }),
  });
}

async function updateRow(id: string, fields: Partial<CalendarEvent>) {
  await db.update(calendarEvents).set(fields).where(eq(calendarEvents.id, id));
}

const UNLINKED = { googleEventId: null, googleUpdatedAt: null, googleSnapshot: null };

/** Removed here, with nothing left to tell Google. */
async function removeWithoutTellingGoogle(id: string) {
  const now = new Date().toISOString();
  await updateRow(id, { ...UNLINKED, deletedAt: now, updatedAt: now });
}

type HomeCmsMatch =
  | { kind: "none" }
  /** The meal or task this event stood for is gone. */
  | { kind: "stale" }
  | { kind: "row"; row: CalendarEvent; replaces?: string }
  | { kind: "meal"; entryId: string };

/** Which of our own events, meals or tasks a Google event is that no row is linked to. */
async function findOwn(gEvent: GoogleEvent): Promise<HomeCmsMatch> {
  const published = await db.query.mealPlanEntries.findFirst({ where: eq(mealPlanEntries.gcalEventId, gEvent.id) });
  const ownId = published
    ? homeCmsId({ sourceType: "meal_plan_entry", sourceId: published.id })
    : gEvent.extendedProperties?.private?.homeCmsId;
  if (!ownId) return { kind: "none" };

  const [sourceType, sourceId] = ownId.split(":");
  if (!sourceId) {
    const row = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, ownId) });
    // Linked to another one already: this is a copy somebody made in Google.
    return row && !row.googleEventId ? { kind: "row", row } : { kind: "none" };
  }

  const source =
    sourceType === "task"
      ? await db.query.tasks.findFirst({ where: eq(tasks.id, sourceId) })
      : await db.query.mealPlanEntries.findFirst({ where: eq(mealPlanEntries.id, sourceId) });
  if (!source) return { kind: "stale" };
  const row = await db.query.calendarEvents.findFirst({
    where: and(eq(calendarEvents.sourceType, sourceType!), eq(calendarEvents.sourceId, sourceId)),
  });
  if (row && !row.googleEventId) return { kind: "row", row };
  // The planner's published event has the shopping list, so it takes the place of the plain one.
  if (row) return published ? { kind: "row", row, replaces: row.googleEventId! } : { kind: "stale" };
  return published ? { kind: "meal", entryId: published.id } : { kind: "stale" };
}

/** Applies one event as Google has it now. Returns whether something changed here. */
async function applyGoogleEvent(gEvent: GoogleEvent, ctx: SyncContext): Promise<boolean> {
  const { timeZone } = ctx;
  const existing = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.googleEventId, gEvent.id) });

  if (gEvent.status === "cancelled") {
    if (!existing) return false;
    if (!existing.deletedAt && !existing.sourceType && changedHere(existing, timeZone)) {
      // Edited here and deleted there: the edit is kept, and goes back to Google as a new event.
      await recordConflict(existing.id, "local", existing);
      await updateRow(existing.id, UNLINKED);
    } else {
      await removeWithoutTellingGoogle(existing.id);
    }
    return true;
  }

  const remote = contentFromGoogle(gEvent, timeZone);
  if (!remote) return false;
  const link = {
    googleEventId: gEvent.id,
    googleUpdatedAt: gEvent.updated ?? null,
    googleSnapshot: snapshotOf(remote, timeZone),
  };
  // Notes and place of a meal or task are Google's to keep: the planner writes the shopping list there.
  const notes = { description: remote.description, location: remote.location };
  const isPrivate = gEvent.visibility === "private" || gEvent.visibility === "confidential";

  if (!existing) {
    const own = await findOwn(gEvent);
    if (own.kind === "stale") return false;
    if (own.kind === "row") {
      if (own.replaces) await deleteEvent(ctx.accessToken, ctx.calendarId, own.replaces);
      const { row } = own;
      if (row.sourceType) await updateRow(row.id, { ...link, ...notes, deletedAt: null });
      // Back from Google's bin.
      else if (row.deletedAt) await updateRow(row.id, { ...link, ...remote, deletedAt: null, updatedAt: gEvent.updated });
      // What Home CMS has now wins, if it differs: the push compares it with the snapshot.
      else await updateRow(row.id, link);
      return true;
    }
    // Google also reports changes outside the window, for years ahead when an event repeats.
    if (dateOnly(remote.endAt) < ctx.today || dateOnly(remote.startAt) > ctx.windowEnd) return false;
    if (own.kind === "none" && isPrivate) return false;
    await db.insert(calendarEvents).values({
      id: randomUUID(),
      ...remote,
      ...link,
      ...(own.kind === "meal"
        ? { sourceType: "meal_plan_entry" as const, sourceId: own.entryId }
        : { fromGoogle: 1 }),
      updatedAt: gEvent.updated ?? new Date().toISOString(),
    });
    return true;
  }

  if (existing.deletedAt) return false; // deleted here, and the push tells Google
  // Google also reports our own changes back to us.
  if (existing.googleUpdatedAt && (gEvent.updated ?? "") <= existing.googleUpdatedAt) return false;
  // Made private in Google after it arrived here.
  if (isPrivate && existing.fromGoogle) {
    await removeWithoutTellingGoogle(existing.id);
    return true;
  }
  if (link.googleSnapshot === existing.googleSnapshot) {
    await updateRow(existing.id, link);
    return false;
  }
  if (existing.sourceType) {
    // The title and time come from the planner or the task list. If Google's differ, the push puts them back.
    await updateRow(existing.id, { ...link, ...notes });
    return false;
  }

  if (changedHere(existing, timeZone) && snapshotOf(existing, timeZone) !== link.googleSnapshot) {
    // Both sides changed: the last edit wins.
    if (!gEvent.updated || toIsoUtc(existing.updatedAt) > gEvent.updated) {
      await recordConflict(existing.id, "local", remote);
      await updateRow(existing.id, link); // ours now differs from the snapshot, so the push sends it
      return false;
    }
    await recordConflict(existing.id, "google", existing);
  }
  await updateRow(existing.id, { ...remote, ...link, updatedAt: gEvent.updated ?? new Date().toISOString() });
  return true;
}

/** Reads what changed since `syncToken`, or everything in the window without one. */
async function pullFromGoogle(ctx: SyncContext, syncToken: string | null) {
  let nextSyncToken: string | null = null;
  let pageToken: string | undefined;
  let pulled = 0;
  const seen = new Set<string>();
  do {
    const page = await listEvents(ctx.accessToken, ctx.calendarId, {
      syncToken: syncToken ?? undefined,
      timeMin: syncToken ? undefined : `${ctx.today}T00:00:00Z`,
      timeMax: syncToken ? undefined : `${ctx.windowEnd}T23:59:59Z`,
      pageToken,
    });
    for (const gEvent of page.items) {
      seen.add(gEvent.id);
      if (await applyGoogleEvent(gEvent, ctx)) pulled++;
    }
    pageToken = page.nextPageToken;
    nextSyncToken = page.nextSyncToken ?? nextSyncToken;
  } while (pageToken);
  return { nextSyncToken, pulled, seen };
}

/** An event moved out of the window, or deleted long ago, is missing from a full read. Asks for each of those by id. */
async function checkMissing(ctx: SyncContext, seen: Set<string>): Promise<number> {
  const linked = await db
    .select()
    .from(calendarEvents)
    .where(and(isNotNull(calendarEvents.googleEventId), isNull(calendarEvents.deletedAt)));
  let pulled = 0;
  for (const event of linked) {
    const id = event.googleEventId!;
    if (seen.has(id) || dateOnly(event.endAt) < ctx.today || dateOnly(event.startAt) > ctx.windowEnd) continue;
    const gEvent = (await getEvent(ctx.accessToken, ctx.calendarId, id)) ?? { id, status: "cancelled" as const };
    if (await applyGoogleEvent(gEvent, ctx)) pulled++;
  }
  return pulled;
}

async function pushOne(event: CalendarEvent, ctx: SyncContext): Promise<void> {
  if (event.deletedAt) {
    await deleteEvent(ctx.accessToken, ctx.calendarId, event.googleEventId!);
    // A meal or task that comes back later starts afresh. Only one deleted in Google keeps its row, to stay away.
    if (event.sourceType) await db.delete(calendarEvents).where(eq(calendarEvents.id, event.id));
    else await updateRow(event.id, UNLINKED);
    return;
  }

  const body = {
    summary: event.title,
    description: event.description,
    location: event.location,
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    timeZone: ctx.timeZone,
  };
  let saved: GoogleEvent | null = null;
  if (event.googleEventId) {
    saved = await updateEvent(ctx.accessToken, ctx.calendarId, event.googleEventId, body);
  }
  // New, or no longer in Google.
  saved ??= await insertEvent(ctx.accessToken, ctx.calendarId, { ...body, homeCmsId: homeCmsId(event) });
  await updateRow(event.id, {
    googleEventId: saved.id,
    googleUpdatedAt: saved.updated ?? null,
    googleSnapshot: snapshotOf(event, ctx.timeZone), // what was sent: an edit made meanwhile still differs from it
  });
}

async function pushToGoogle(ctx: SyncContext): Promise<{ pushed: number; failed: number }> {
  const rows = await db
    .select()
    .from(calendarEvents)
    .where(or(isNull(calendarEvents.deletedAt), isNotNull(calendarEvents.googleEventId)));
  const waiting = rows.filter((event) => {
    if (event.deletedAt) return true;
    // Events that were over before sync was turned on stay out of Google.
    if (!event.googleEventId) return dateOnly(event.endAt) >= ctx.today;
    return changedHere(event, ctx.timeZone);
  });

  let pushed = 0;
  let failed = 0;
  for (const event of waiting) {
    try {
      await pushOne(event, ctx);
      pushed++;
    } catch (error) {
      // One event Google won't take, such as an invitation from someone else, must not stop the rest.
      if (!(error instanceof GoogleApiError && error.isAboutOneEvent)) throw error;
      failed++;
    }
  }
  return { pushed, failed };
}

export async function runSyncCycle(now: Date = new Date()): Promise<{ ran: boolean; reason?: string }> {
  const settings = await getCalendarSyncSettings();
  if (!settings.enabled) return { ran: false, reason: "disabled" };
  if (!settings.ownerId || !settings.calendarId) return { ran: false, reason: "no linked Google account" };

  const householdZone = await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE);
  const timeZone = householdZone && isValidTimeZone(householdZone) ? householdZone : "UTC";
  const today = todayInZone(now, timeZone);
  const startedAt = new Date().toISOString();
  const state = await getOrCreateSyncState(settings.ownerId, settings.calendarId);
  const ctx: SyncContext = {
    accessToken: await getAccessTokenForUser(settings.ownerId),
    calendarId: settings.calendarId,
    timeZone,
    today,
    windowEnd: addDays(today, WINDOW_DAYS),
  };
  await followTimeZone(timeZone);

  let pulled = 0;
  let nextSyncToken = state.syncToken;
  if (state.syncToken) {
    try {
      const changes = await pullFromGoogle(ctx, state.syncToken);
      pulled += changes.pulled;
      nextSyncToken = changes.nextSyncToken;
    } catch (e) {
      if (!(e instanceof GoogleSyncTokenExpiredError)) throw e;
      nextSyncToken = null;
    }
  }
  const full =
    !nextSyncToken ||
    !state.lastFullSyncAt ||
    Date.parse(startedAt) - Date.parse(state.lastFullSyncAt) >= FULL_SYNC_EVERY_MS;
  if (full) {
    const everything = await pullFromGoogle(ctx, null);
    pulled += everything.pulled + (await checkMissing(ctx, everything.seen));
    nextSyncToken = everything.nextSyncToken;
  }

  // After the pull, so a dinner published from the planner is found before a second event is made for it.
  await materializeCalendarEvents(WINDOW_DAYS, today, timeZone);
  const { pushed, failed } = await pushToGoogle(ctx);

  await db
    .update(googleCalendarSyncState)
    .set({
      syncToken: nextSyncToken,
      lastPolledAt: startedAt,
      lastFullSyncAt: full ? startedAt : state.lastFullSyncAt,
    })
    .where(eq(googleCalendarSyncState.id, state.id));

  const notSent = failed ? `, ${failed} not accepted by Google` : "";
  return { ran: true, reason: `pulled ${pulled}, pushed ${pushed}${notSent}` };
}
