// Thin wrapper around the Google Calendar REST API v3 — isolated in its own
// module so the sync engine's actual logic (materialize/pull/push/conflict
// resolution) can be unit-tested by mocking these few functions instead of
// mocking global fetch call-by-call.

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
async function googleApiError(action: string, res: Response): Promise<Error> {
  const body = await res.json().catch(() => null);
  const reason: unknown = body?.error?.errors?.[0]?.reason;
  const detail = typeof reason === "string" && /^[A-Za-z]{1,40}$/.test(reason) ? ` ${reason}` : "";
  return new Error(`CALENDAR_ERROR: Google ${action} failed (${res.status}${detail})`);
}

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
  const params = new URLSearchParams();
  if (options.syncToken) {
    params.set("syncToken", options.syncToken);
  } else {
    if (options.timeMin) params.set("timeMin", options.timeMin);
    if (options.timeMax) params.set("timeMax", options.timeMax);
    params.set("singleEvents", "true");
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
  return { start: { dateTime: event.startAt, timeZone }, end: { dateTime: event.endAt, timeZone } };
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
    }),
  });
  if (!res.ok) throw await googleApiError("insert event", res);
  return res.json();
}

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
): Promise<GoogleEvent> {
  const res = await fetch(`${baseUrl(calendarId)}/${encodeURIComponent(googleEventId)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: event.summary,
      description: event.description ?? undefined,
      location: event.location ?? undefined,
      ...googleTimes(event, event.timeZone),
    }),
  });
  if (!res.ok) throw await googleApiError("update event", res);
  return res.json();
}

export async function deleteEvent(accessToken: string, calendarId: string, googleEventId: string): Promise<void> {
  // Best-effort — matches the existing deleteCalendarEvent's error-swallowing
  // behavior in sync.ts, same reasoning: a failed cleanup delete shouldn't
  // block the rest of a sync cycle.
  try {
    await fetch(`${baseUrl(calendarId)}/${encodeURIComponent(googleEventId)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    // ignore
  }
}
