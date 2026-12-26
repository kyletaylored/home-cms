import { randomUUID } from "node:crypto";
import { eq, and, or, isNull, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  googleCalendarSyncState,
  calendarSyncConflicts,
  mealPlanEntries,
  SETTING_KEYS,
  type CalendarEvent,
} from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { todayInZone } from "@/lib/date";
import { isValidTimeZone } from "@/lib/timezone";
import { getAccessTokenForUser } from "@/lib/calendar/sync";
import { addDays, dateOnly } from "@/lib/calendar/dateRange";
import { getCalendarSyncSettings } from "@/lib/calendar/syncSettings";
import { materializeCalendarEvents } from "@/lib/calendar/materialize";
import { toIsoUtc, toWallTime } from "@/lib/calendar/wallTime";
import {
  listEvents,
  insertEvent,
  updateEvent,
  deleteEvent,
  googleTimes,
  GoogleApiError,
  GoogleSyncTokenExpiredError,
  type GoogleEvent,
} from "@/lib/calendar/googleCalendarApi";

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
  startedAt: string;
  /** When the last finished sync started. Null for the first one. */
  lastPolledAt: string | null;
}

type EventFields = Pick<CalendarEvent, "title" | "description" | "location" | "startAt" | "endAt" | "allDay">;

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

function changedHere(event: CalendarEvent, lastPolledAt: string | null): boolean {
  return lastPolledAt !== null && toIsoUtc(event.updatedAt) > lastPolledAt;
}

function fieldsFromGoogle(event: GoogleEvent, timeZone: string): EventFields | null {
  const start = event.start?.dateTime ?? event.start?.date;
  const end = event.end?.dateTime ?? event.end?.date;
  if (!start || !end) return null;
  return {
    title: event.summary?.trim() || "(untitled)",
    description: event.description ?? null,
    location: event.location ?? null,
    startAt: toWallTime(start, timeZone),
    endAt: toWallTime(end, timeZone),
    allDay: event.start?.date ? 1 : 0,
  };
}

/** Compared the way Google sees them: the two sides write the end of an all-day event differently. */
function isSameEvent(a: EventFields, b: EventFields, timeZone: string): boolean {
  const key = (e: EventFields) =>
    JSON.stringify([
      e.title.trim() || "(untitled)",
      e.description?.trim() || null,
      e.location?.trim() || null,
      googleTimes({ ...e, startAt: toWallTime(e.startAt, timeZone), endAt: toWallTime(e.endAt, timeZone) }, timeZone),
    ]);
  return key(a) === key(b);
}

async function recordConflict(calendarEventId: string, keptSide: "local" | "google", losing: EventFields) {
  await db.insert(calendarSyncConflicts).values({
    id: randomUUID(),
    calendarEventId,
    keptSide,
    discardedSnapshot: JSON.stringify({ title: losing.title, startAt: losing.startAt, endAt: losing.endAt }),
  });
}

/** Removed here, with nothing left to tell Google. */
async function removeWithoutTellingGoogle(id: string) {
  const now = new Date().toISOString();
  await db
    .update(calendarEvents)
    .set({ deletedAt: now, updatedAt: now, googleEventId: null, googleUpdatedAt: null })
    .where(eq(calendarEvents.id, id));
}

/**
 * Applies one change from Google. Returns the id of an event that must be sent again although nobody changed it here:
 * a meal or task that was edited in Google. Those are only ever changed in Home CMS.
 */
async function applyGoogleEvent(gEvent: GoogleEvent, ctx: SyncContext): Promise<{ applied: boolean; resend?: string }> {
  const existing = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.googleEventId, gEvent.id) });

  if (gEvent.status === "cancelled") {
    if (!existing) return { applied: false };
    if (!existing.deletedAt && !existing.sourceType && changedHere(existing, ctx.lastPolledAt)) {
      // Edited here and deleted there: the edit is kept, and goes back to Google as a new event.
      await recordConflict(existing.id, "local", existing);
      await db
        .update(calendarEvents)
        .set({ googleEventId: null, googleUpdatedAt: null })
        .where(eq(calendarEvents.id, existing.id));
    } else {
      await removeWithoutTellingGoogle(existing.id);
    }
    return { applied: true };
  }

  const remote = fieldsFromGoogle(gEvent, ctx.timeZone);
  if (!remote) return { applied: false };
  const isPrivate = gEvent.visibility === "private" || gEvent.visibility === "confidential";

  if (!existing) {
    // Google also reports changes outside the window, for years ahead when an event repeats.
    if (isPrivate || dateOnly(remote.endAt) < ctx.today || dateOnly(remote.startAt) > ctx.windowEnd) {
      return { applied: false };
    }
    // A dinner the planner published to this same calendar is already on the calendar as a meal.
    const published = await db.query.mealPlanEntries.findFirst({ where: eq(mealPlanEntries.gcalEventId, gEvent.id) });
    if (published) return { applied: false };
    await db.insert(calendarEvents).values({
      id: randomUUID(),
      ...remote,
      googleEventId: gEvent.id,
      googleUpdatedAt: gEvent.updated ?? null,
      updatedAt: ctx.lastPolledAt ?? ctx.startedAt, // see below
    });
    return { applied: true };
  }

  if (existing.deletedAt) return { applied: false }; // deleted here, and the push tells Google
  // Nothing new since we last sent or read it: Google also reports our own changes back to us.
  if (existing.googleUpdatedAt && (gEvent.updated ?? "") <= existing.googleUpdatedAt) return { applied: false };
  if (existing.sourceType) {
    if (isSameEvent(existing, remote, ctx.timeZone)) return { applied: false };
    return { applied: false, resend: existing.id };
  }
  // Made private in Google after it arrived here.
  if (isPrivate && existing.createdByMemberId === null) {
    await removeWithoutTellingGoogle(existing.id);
    return { applied: true };
  }

  if (isSameEvent(existing, remote, ctx.timeZone)) {
    await db
      .update(calendarEvents)
      .set({ googleUpdatedAt: gEvent.updated ?? null })
      .where(eq(calendarEvents.id, existing.id));
    return { applied: false };
  }

  if (changedHere(existing, ctx.lastPolledAt)) {
    // Both sides changed: the last edit wins.
    if (!gEvent.updated || toIsoUtc(existing.updatedAt) > gEvent.updated) {
      await recordConflict(existing.id, "local", remote);
      return { applied: false }; // still counts as changed here, so the push sends it
    }
    await recordConflict(existing.id, "google", existing);
  }
  await db
    .update(calendarEvents)
    .set({
      ...remote,
      googleUpdatedAt: gEvent.updated ?? null,
      // Not "now": that would look like an edit made here, and be sent straight back.
      updatedAt: ctx.lastPolledAt ?? existing.updatedAt,
    })
    .where(eq(calendarEvents.id, existing.id));
  return { applied: true };
}

async function pullFromGoogle(
  ctx: SyncContext,
  syncToken: string | null,
): Promise<{ nextSyncToken: string | null; pulled: number; resend: Set<string> }> {
  let nextSyncToken: string | null = null;
  let pageToken: string | undefined;
  let pulled = 0;
  const resend = new Set<string>();
  do {
    const page = await listEvents(ctx.accessToken, ctx.calendarId, {
      syncToken: syncToken ?? undefined,
      timeMin: syncToken ? undefined : `${ctx.today}T00:00:00Z`,
      timeMax: syncToken ? undefined : `${ctx.windowEnd}T23:59:59Z`,
      pageToken,
    });
    for (const gEvent of page.items) {
      const result = await applyGoogleEvent(gEvent, ctx);
      if (result.applied) pulled++;
      if (result.resend) resend.add(result.resend);
    }
    pageToken = page.nextPageToken;
    nextSyncToken = page.nextSyncToken ?? nextSyncToken;
  } while (pageToken);
  return { nextSyncToken, pulled, resend };
}

async function pushOne(event: CalendarEvent, ctx: SyncContext): Promise<void> {
  const body = {
    summary: event.title,
    description: event.description,
    location: event.location,
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    timeZone: ctx.timeZone,
  };

  if (event.deletedAt) {
    await deleteEvent(ctx.accessToken, ctx.calendarId, event.googleEventId!);
    await db
      .update(calendarEvents)
      .set({ googleEventId: null, googleUpdatedAt: null })
      .where(eq(calendarEvents.id, event.id));
    return;
  }

  let saved: GoogleEvent | null = null;
  if (event.googleEventId) {
    saved = await updateEvent(ctx.accessToken, ctx.calendarId, event.googleEventId, body);
  }
  // New, or no longer in Google.
  saved ??= await insertEvent(ctx.accessToken, ctx.calendarId, body);
  await db
    .update(calendarEvents)
    .set({ googleEventId: saved.id, googleUpdatedAt: saved.updated ?? null })
    .where(eq(calendarEvents.id, event.id));
}

async function pushToGoogle(ctx: SyncContext, resend: Set<string>): Promise<{ pushed: number; failed: number }> {
  const rows = await db
    .select()
    .from(calendarEvents)
    .where(or(isNull(calendarEvents.deletedAt), isNotNull(calendarEvents.googleEventId)));
  const waiting = rows.filter((event) => {
    if (event.deletedAt) return true;
    // Events that were over before sync was turned on stay out of Google.
    if (!event.googleEventId) return dateOnly(event.endAt) >= ctx.today;
    return changedHere(event, ctx.lastPolledAt) || resend.has(event.id);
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

  await materializeCalendarEvents(WINDOW_DAYS, today, timeZone);

  // Taken before anything is read, so an edit made while this runs is sent next time.
  const startedAt = new Date().toISOString();
  const state = await getOrCreateSyncState(settings.ownerId, settings.calendarId);
  const ctx: SyncContext = {
    accessToken: await getAccessTokenForUser(settings.ownerId),
    calendarId: settings.calendarId,
    timeZone,
    today,
    windowEnd: addDays(today, WINDOW_DAYS),
    startedAt,
    lastPolledAt: state.lastPolledAt,
  };

  let full =
    !state.syncToken ||
    !state.lastFullSyncAt ||
    Date.parse(startedAt) - Date.parse(state.lastFullSyncAt) >= FULL_SYNC_EVERY_MS;
  let pull: Awaited<ReturnType<typeof pullFromGoogle>>;
  try {
    pull = await pullFromGoogle(ctx, full ? null : state.syncToken);
  } catch (e) {
    if (!(e instanceof GoogleSyncTokenExpiredError)) throw e;
    full = true;
    pull = await pullFromGoogle(ctx, null);
  }

  const { pushed, failed } = await pushToGoogle(ctx, pull.resend);

  await db
    .update(googleCalendarSyncState)
    .set({
      syncToken: pull.nextSyncToken,
      lastPolledAt: startedAt,
      lastFullSyncAt: full ? startedAt : state.lastFullSyncAt,
    })
    .where(eq(googleCalendarSyncState.id, state.id));

  const notSent = failed ? `, ${failed} not accepted by Google` : "";
  return { ran: true, reason: `pulled ${pull.pulled}, pushed ${pushed}${notSent}` };
}
