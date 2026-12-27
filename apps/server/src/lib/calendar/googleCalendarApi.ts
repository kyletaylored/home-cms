// Thin wrapper around the Google Calendar REST API v3 — isolated in its own
// module so the sync engine's actual logic (materialize/pull/push/conflict
// resolution) can be unit-tested by mocking these few functions instead of
// mocking global fetch call-by-call.

import { randomUUID } from "node:crypto";
import { addDays } from "./dateRange";
import { allDayExclusiveEnd } from "./ical";

export interface GoogleEvent {
  id: string;
  status?: "confirmed" | "tentative" | "cancelled";
  summary?: string;
  description?: string;
  location?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  updated?: string; // RFC3339
  /**
   * Ours: which event, meal or task in Home CMS this is (`homeCmsId`), and the id we gave the event in Google
   * (`homeCmsEventId`). Google keeps them out of sight.
   */
  extendedProperties?: { private?: Record<string, string> };
  /** Only on a repeating series itself, which the sync never links to: `listEvents` gives its events one by one. */
  recurrence?: string[];
  /** On one event of a repeating series: the id of the series. */
  recurringEventId?: string;
  visibility?: "default" | "public" | "private" | "confidential";
}

export interface GoogleEventsPage {
  items: GoogleEvent[];
  nextSyncToken?: string;
  nextPageToken?: string;
}

/**
 * An error naming the HTTP status and Google's own reason word, such as `rateLimitExceeded` or
 * `insufficientPermissions`: both come as a 403, and only one is fixed by reconnecting. Nothing else from the reply is kept.
 */
export class GoogleApiError extends Error {
  /** Google refused this one event. Anything else (rate limits, access, outages) would stop every other event too. */
  readonly isAboutOneEvent: boolean;

  constructor(action: string, status: number, reason: string) {
    super(`CALENDAR_ERROR: Google ${action} failed (${status}${reason ? ` ${reason}` : ""})`);
    this.name = "GoogleApiError";
    this.isAboutOneEvent =
      status === 400 ||
      status === 409 ||
      status === 412 ||
      (status === 403 && !/limit|quota|insufficient|requiredAccessLevel|accessNotConfigured/i.test(reason));
  }
}

async function googleApiError(action: string, res: Response): Promise<GoogleApiError> {
  const body = await res.json().catch(() => null);
  const reason: unknown = body?.error?.errors?.[0]?.reason;
  return new GoogleApiError(action, res.status, typeof reason === "string" && /^[A-Za-z]{1,40}$/.test(reason) ? reason : "");
}

const isGone = (res: Response) => res.status === 404 || res.status === 410;

export class GoogleSyncTokenExpiredError extends Error {
  constructor() {
    super("Google Calendar sync token expired (410 Gone)");
    this.name = "GoogleSyncTokenExpiredError";
  }
}

function baseUrl(calendarId: string): string {
  return `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
}

export async function listEvents(
  accessToken: string,
  calendarId: string,
  options: { syncToken?: string; timeMin?: string; timeMax?: string; pageToken?: string },
): Promise<GoogleEventsPage> {
  // Google wants the same singleEvents with a sync token as in the full read that gave it. showDeleted makes a full read
  // report deletions too, as reading with a token always does.
  const params = new URLSearchParams({ singleEvents: "true", showDeleted: "true", maxResults: "2500" });
  if (options.syncToken) {
    params.set("syncToken", options.syncToken);
  } else {
    if (options.timeMin) params.set("timeMin", options.timeMin);
    if (options.timeMax) params.set("timeMax", options.timeMax);
  }
  if (options.pageToken) params.set("pageToken", options.pageToken);

  const res = await fetch(`${baseUrl(calendarId)}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 410) throw new GoogleSyncTokenExpiredError();
  if (!res.ok) throw await googleApiError("list events", res);

  const json = await res.json();
  return { items: json.items ?? [], nextSyncToken: json.nextSyncToken, nextPageToken: json.nextPageToken };
}

/** What marks an event we make in Google. We choose its id, so that a copy, which gets another one, can be told apart. */
export function ownMark(homeCmsId: string, googleEventId: string) {
  return { id: googleEventId, extendedProperties: { private: { homeCmsId, homeCmsEventId: googleEventId } } };
}

/** Google takes 5 to 1024 of the characters 0-9 and a-v. */
export const newGoogleEventId = () => randomUUID().replaceAll("-", "");

/** Whether we made this event, or the series it is part of. A copy someone made in Google carries our marks too. */
export function isMadeByUs(event: GoogleEvent): boolean {
  return event.extendedProperties?.private?.homeCmsEventId === (event.recurringEventId ?? event.id);
}

async function findAll(accessToken: string, url: string, params: URLSearchParams): Promise<GoogleEvent[]> {
  const found: GoogleEvent[] = [];
  let pageToken: string | undefined;
  do {
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`${url}?${params.toString()}`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw await googleApiError("find event", res);
    const json = await res.json();
    found.push(...(json.items ?? []));
    pageToken = json.nextPageToken; // a page can be empty and still have a next one
  } while (pageToken);
  return found;
}

/** The events with one Home CMS id, however far ahead they are: ours, and copies someone made. A series comes as itself. */
export async function findEventsByHomeCmsId(accessToken: string, calendarId: string, id: string): Promise<GoogleEvent[]> {
  return findAll(accessToken, baseUrl(calendarId), new URLSearchParams({ privateExtendedProperty: `homeCmsId=${id}` }));
}

/** The events of one repeating series around a day: a day too many on both sides, so that it holds in every time zone. */
export async function findEventsOfSeries(
  accessToken: string,
  calendarId: string,
  seriesId: string,
  day: string,
): Promise<GoogleEvent[]> {
  const params = new URLSearchParams({
    timeMin: `${addDays(day, -1)}T00:00:00Z`,
    timeMax: `${addDays(day, 2)}T00:00:00Z`,
  });
  return findAll(accessToken, `${baseUrl(calendarId)}/${encodeURIComponent(seriesId)}/instances`, params);
}

/** Null when the calendar doesn't have it (any more). */
export async function getEvent(accessToken: string, calendarId: string, googleEventId: string): Promise<GoogleEvent | null> {
  const res = await fetch(`${baseUrl(calendarId)}/${encodeURIComponent(googleEventId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (isGone(res)) return null;
  if (!res.ok) throw await googleApiError("read event", res);
  return res.json();
}

type GoogleTime = { date: string } | { dateTime: string; timeZone: string };

/**
 * Google wants all-day events as `{ date }` with an exclusive end date, and timed events as `{ dateTime, timeZone }`.
 * All-day is decided by the event's flag, not the string's shape: app-created all-day events are stored as
 * `T00:00:00`/`T23:59:00`, Google-pulled ones as bare dates (end already exclusive).
 */
export function googleTimes(
  event: { startAt: string; endAt: string; allDay?: boolean | number | null },
  timeZone: string,
): { start: GoogleTime; end: GoogleTime } {
  if (event.allDay) {
    return {
      start: { date: event.startAt.slice(0, 10) },
      end: { date: allDayExclusiveEnd(event.startAt, event.endAt) },
    };
  }
  return {
    start: { dateTime: withSeconds(event.startAt), timeZone },
    end: { dateTime: withSeconds(event.endAt), timeZone },
  };
}

/** Google refuses "2026-07-15T16:00". */
function withSeconds(value: string): string {
  return /T\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
}

export async function insertEvent(
  accessToken: string,
  calendarId: string,
  event: {
    summary: string;
    description?: string | null;
    location?: string | null;
    startAt: string;
    endAt: string;
    allDay?: boolean | number | null;
    timeZone: string;
    homeCmsId: string;
  },
): Promise<GoogleEvent> {
  const res = await fetch(baseUrl(calendarId), {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: event.summary,
      description: event.description ?? undefined,
      location: event.location ?? undefined,
      ...googleTimes(event, event.timeZone),
      ...ownMark(event.homeCmsId, newGoogleEventId()),
    }),
  });
  if (!res.ok) throw await googleApiError("insert event", res);
  return res.json();
}

/** Null when the event is no longer in Google. */
export async function updateEvent(
  accessToken: string,
  calendarId: string,
  googleEventId: string,
  event: {
    summary: string;
    description?: string | null;
    location?: string | null;
    startAt: string;
    endAt: string;
    allDay?: boolean | number | null;
    timeZone: string;
  },
): Promise<GoogleEvent | null> {
  const { start, end } = googleTimes(event, event.timeZone);
  const res = await fetch(`${baseUrl(calendarId)}/${encodeURIComponent(googleEventId)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: event.summary,
      // A PATCH keeps what it isn't told about, so what was cleared here is sent as null: also the other kind of time,
      // for an event that is now all day, or no longer is.
      description: event.description ?? null,
      location: event.location ?? null,
      start: { date: null, dateTime: null, ...start },
      end: { date: null, dateTime: null, ...end },
    }),
  });
  if (isGone(res)) return null;
  if (!res.ok) throw await googleApiError("update event", res);
  // Google can answer 200 for a deleted event, which then stays deleted.
  const saved: GoogleEvent = await res.json();
  return saved.status === "cancelled" ? null : saved;
}

export async function deleteEvent(accessToken: string, calendarId: string, googleEventId: string): Promise<void> {
  const res = await fetch(`${baseUrl(calendarId)}/${encodeURIComponent(googleEventId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && !isGone(res)) throw await googleApiError("delete event", res);
}
