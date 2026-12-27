import { randomUUID } from "node:crypto";
import { eq, and, or, isNull, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  googleCalendarSyncState,
  calendarSyncConflicts,
  mealPlanEntries,
  tasks,
  SETTING_KEYS,
  type CalendarEvent,
} from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { todayInZone } from "@/lib/date";
import { isValidTimeZone } from "@/lib/timezone";
import { getAccessTokenForUser } from "@/lib/calendar/sync";
import { addDays, dateOnly } from "@/lib/calendar/dateRange";
import { getCalendarSyncSettings } from "@/lib/calendar/syncSettings";
import { followTimeZone } from "@/lib/calendar/followTimeZone";
import { materializeCalendarEvents } from "@/lib/calendar/materialize";
import { toIsoUtc, toWallTime } from "@/lib/calendar/wallTime";
import {
  contentFromGoogle,
  contentOfSnapshot,
  homeCmsId,
  snapshotOf,
  type EventContent,
} from "@/lib/calendar/eventContent";
import {
  listEvents,
  getEvent,
  findEventsByHomeCmsId,
  findEventsOfSeries,
  insertEvent,
  isMadeByUs,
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
 *  - Every event we send carries its Home CMS id and its own Google id, so an event we made is recognised even if we never
 *    heard back. A copy someone makes of it has another Google id, and is never taken for ours.
 *  - `google_event_id` on a deleted row means Google still has to be told. Nothing else
 *    deletes in Google.
 *  - A row stands for one event, never for a repeating series: changing or deleting that would change every event in it.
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

/** Removed here because of Google, so there is nothing left to tell it. */
async function removeWithoutTellingGoogle(id: string) {
  const now = new Date().toISOString();
  await updateRow(id, { ...UNLINKED, deletedAt: now, updatedAt: now });
}

/** Google's version is the newer one. Without a time to go by, ours is. */
const isNewer = (gEvent: GoogleEvent, than: string | null) =>
  Boolean(gEvent.updated) && (!than || gEvent.updated! > toIsoUtc(than));

type HomeCmsMatch =
  | { kind: "none" }
  /** The meal or task this event stood for is gone. */
  | { kind: "stale" }
  | { kind: "row"; row: CalendarEvent; replaces?: string }
  | { kind: "meal"; entryId: string };

/** Which of our own events, meals or tasks a Google event is that no row is linked to. */
async function findOwn(gEvent: GoogleEvent, timeZone: string): Promise<HomeCmsMatch> {
  const published = await db.query.mealPlanEntries.findFirst({ where: eq(mealPlanEntries.gcalEventId, gEvent.id) });
  const ownId = published
    ? homeCmsId({ sourceType: "meal_plan_entry", sourceId: published.id })
    : gEvent.extendedProperties?.private?.homeCmsId;
  if (!ownId) return { kind: "none" };

  const [sourceType, sourceId] = ownId.split(":");
  // A copy somebody made in Google: of an event it is one of its own, of a meal or task it stays out of Home CMS.
  if (!published && !isMadeByUs(gEvent)) return { kind: sourceId ? "stale" : "none" };
  // Only the event on the row's own day can take its place in a series.
  const start = gEvent.start?.dateTime ?? gEvent.start?.date ?? "";
  const isOnDayOf = (row: CalendarEvent) =>
    !gEvent.recurringEventId || dateOnly(toWallTime(start, timeZone)) === dateOnly(row.startAt);
  if (!sourceId) {
    const row = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, ownId) });
    if (!row || row.googleEventId) return { kind: "none" };
    // Deleted here while it wasn't linked. Shown again, because deleting in Google needs a link.
    if (row.deletedAt && (gEvent.recurringEventId || !isNewer(gEvent, row.deletedAt))) return { kind: "none" };
    if (!isOnDayOf(row)) return { kind: "none" };
    return { kind: "row", row };
  }

  const source =
    sourceType === "task"
      ? await db.query.tasks.findFirst({ where: eq(tasks.id, sourceId) })
      : await db.query.mealPlanEntries.findFirst({ where: eq(mealPlanEntries.id, sourceId) });
  if (!source) return { kind: "stale" };
  const row = await db.query.calendarEvents.findFirst({
    where: and(eq(calendarEvents.sourceType, sourceType!), eq(calendarEvents.sourceId, sourceId)),
  });
  if (row && !row.googleEventId) {
    const stayedAway = row.deletedAt && !isNewer(gEvent, row.deletedAt);
    return stayedAway || !isOnDayOf(row) ? { kind: "stale" } : { kind: "row", row };
  }
  // The planner's published event has the shopping list, so it takes the place of the plain one.
  if (row) return published ? { kind: "row", row, replaces: row.googleEventId! } : { kind: "stale" };
  return published ? { kind: "meal", entryId: published.id } : { kind: "stale" };
}

/**
 * Someone made an event of ours repeat in Google. Google then lists the events of the series, each with its own id. The one
 * on our event's day takes its place.
 */
async function takePlaceInSeries(gEvent: GoogleEvent, ctx: SyncContext): Promise<CalendarEvent | undefined> {
  if (!gEvent.recurringEventId || gEvent.status === "cancelled") return undefined;
  const row = await db.query.calendarEvents.findFirst({
    where: eq(calendarEvents.googleEventId, gEvent.recurringEventId),
  });
  const content = contentFromGoogle(gEvent, ctx.timeZone);
  if (!row?.googleSnapshot || !content) return undefined;
  const { startAt } = contentOfSnapshot(row.googleSnapshot);
  if (dateOnly(startAt) !== dateOnly(content.startAt)) return undefined;
  const link = { googleEventId: gEvent.id, googleUpdatedAt: null };
  await updateRow(row.id, link);
  return { ...row, ...link };
}

/** Applies one event as Google has it now. Returns whether something changed here. */
async function applyGoogleEvent(gEvent: GoogleEvent, ctx: SyncContext): Promise<boolean> {
  const { timeZone } = ctx;
  const existing =
    (await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.googleEventId, gEvent.id) })) ??
    (await takePlaceInSeries(gEvent, ctx));

  // Our single event is just as gone when it became a series without one on its day.
  if (gEvent.status === "cancelled" || gEvent.recurrence) {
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
    const own = await findOwn(gEvent, timeZone);
    if (own.kind === "stale") return false;
    if (own.kind === "row") {
      if (own.replaces) {
        const replaced = await getEvent(ctx.accessToken, ctx.calendarId, own.replaces);
        if (replaced && !replaced.recurrence) await deleteEvent(ctx.accessToken, ctx.calendarId, own.replaces);
      }
      const { row } = own;
      if (row.sourceType) {
        await updateRow(row.id, { ...link, ...notes, deletedAt: null });
        return true;
      }
      if (row.deletedAt) {
        // Back from Google's bin.
        await updateRow(row.id, { ...link, ...remote, deletedAt: null, updatedAt: gEvent.updated });
        return true;
      }
      // Changed on either side while it wasn't linked: the last edit wins.
      const differs = snapshotOf(row, timeZone) !== link.googleSnapshot;
      const takeTheirs = differs && isNewer(gEvent, row.updatedAt);
      if (differs) await recordConflict(row.id, takeTheirs ? "google" : "local", takeTheirs ? row : remote);
      await updateRow(row.id, takeTheirs ? { ...link, ...remote, updatedAt: gEvent.updated } : link);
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
    if (!isNewer(gEvent, existing.updatedAt)) {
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

/** The event of a repeating series that is on this day and that no row is linked to. */
async function findInSeries(seriesId: string, day: string, ctx: SyncContext): Promise<GoogleEvent | undefined> {
  for (const gEvent of await findEventsOfSeries(ctx.accessToken, ctx.calendarId, seriesId, day)) {
    const content = gEvent.status === "cancelled" ? null : contentFromGoogle(gEvent, ctx.timeZone);
    if (content && dateOnly(content.startAt) === day && (await isUnlinked(gEvent))) return gEvent;
  }
  return undefined;
}

const isUnlinked = async (gEvent: GoogleEvent) =>
  !(await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.googleEventId, gEvent.id) }));

/** An event we made before, whose link was lost: Google's answer never came, or another calendar was used in between. */
async function findLostEvent(event: CalendarEvent, ctx: SyncContext): Promise<GoogleEvent | undefined> {
  const found = await findEventsByHomeCmsId(ctx.accessToken, ctx.calendarId, homeCmsId(event));
  const ours = found.filter((gEvent) => gEvent.status !== "cancelled" && isMadeByUs(gEvent));
  for (const gEvent of ours) {
    if (!gEvent.recurrence && !gEvent.recurringEventId && (await isUnlinked(gEvent))) return gEvent;
  }
  for (const gEvent of ours) {
    if (!gEvent.recurrence) continue;
    const inSeries = await findInSeries(gEvent.id, dateOnly(event.startAt), ctx);
    if (inSeries) return inSeries;
  }
  return undefined;
}

async function pushOne(waiting: CalendarEvent, ctx: SyncContext): Promise<void> {
  let event = waiting;
  // First look at what is there: an event that became a series must not be changed or deleted as a whole.
  let current = event.googleEventId
    ? await getEvent(ctx.accessToken, ctx.calendarId, event.googleEventId)
    : await findLostEvent(event, ctx);
  // Someone made it repeat, and no sync has read that: the event of the series on its day is the one.
  const seriesId = current?.recurrence ? current.id : null;
  if (current?.recurrence && event.googleSnapshot) {
    const day = dateOnly(contentOfSnapshot(event.googleSnapshot).startAt);
    current = (await findInSeries(current.id, day, ctx)) ?? current;
  }
  // And one that was edited there since the last sync read it must not be overwritten without comparing the two.
  const isUnread = !event.deletedAt && current?.updated !== event.googleUpdatedAt;
  if (current && (current.id !== event.googleEventId || current.recurrence || isUnread)) {
    await applyGoogleEvent(current, ctx);
    const row = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, event.id) });
    if (!row || (row.deletedAt ? !row.googleEventId : row.googleEventId && !changedHere(row, ctx.timeZone))) return;
    // Still linked to the whole series, because the row changed meanwhile. The next sync tries again.
    if (seriesId && row.googleEventId === seriesId) return;
    event = row;
  }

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
  // Events that were over before sync was turned on stay out of Google, also with a link from before there were snapshots.
  const candidates = rows.filter(
    (event) => event.googleSnapshot || event.deletedAt || dateOnly(event.endAt) >= ctx.today,
  );

  let pushed = 0;
  let failed = 0;
  for (const event of candidates) {
    try {
      if (!event.deletedAt && event.googleEventId && !changedHere(event, ctx.timeZone)) continue;
      await pushOne(event, ctx);
      pushed++;
    } catch (error) {
      // One event Google won't take, such as an invitation from someone else, must not stop the rest.
      // Nor one with a date that can't be read, from before dates were checked.
      const isAboutOneEvent = error instanceof RangeError || (error instanceof GoogleApiError && error.isAboutOneEvent);
      if (!isAboutOneEvent) throw error;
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
  await followTimeZone(timeZone, today);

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
