import type { CalendarEvent } from "@/lib/db/schema";
import { googleTimes, type GoogleEvent } from "./googleCalendarApi";
import { toInstant, toWallTime } from "./wallTime";

export type EventContent = Pick<CalendarEvent, "title" | "description" | "location" | "startAt" | "endAt" | "allDay">;

/** What we write on the Google event to recognise it: the meal or task it stands for, or else the event's own id. */
export function homeCmsId(
  event: { sourceType: string; sourceId: string } | { sourceType: null; id: string } | CalendarEvent,
): string {
  if (event.sourceType !== null) return `${event.sourceType}:${event.sourceId}`;
  return "id" in event ? event.id : "";
}

export function contentFromGoogle(event: GoogleEvent, timeZone: string): EventContent | null {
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

/**
 * An event's content in one fixed form, for `google_snapshot`. Two events with the same snapshot look the same in Google:
 * the two sides write the end of an all-day event differently, for example.
 */
export function snapshotOf(event: EventContent, timeZone: string): string {
  const { start, end } = googleTimes(
    { ...event, startAt: toWallTime(event.startAt, timeZone), endAt: toWallTime(event.endAt, timeZone) },
    timeZone,
  );
  const value = (time: typeof start) => ("date" in time ? time.date : time.dateTime);
  return JSON.stringify([
    event.title.trim() || "(untitled)",
    event.description?.trim() || null,
    event.location?.trim() || null,
    value(start),
    value(end),
  ]);
}

export function contentOfSnapshot(snapshot: string): { startAt: string } {
  return { startAt: (JSON.parse(snapshot) as string[])[3]! };
}

/** The same moment on the clock of another time zone. All-day dates don't move. */
export function moveToZone(value: string, from: string, to: string): string {
  return value.length === 10 ? value : toWallTime(toInstant(value, from), to);
}

export function moveSnapshotToZone(snapshot: string, from: string, to: string): string {
  const [title, description, location, start, end] = JSON.parse(snapshot) as string[];
  return JSON.stringify([title, description, location, moveToZone(start!, from, to), moveToZone(end!, from, to)]);
}

/** Leaves out what only the sync needs. */
export function toApiEvent({ googleSnapshot: _snapshot, fromGoogle: _fromGoogle, ...event }: CalendarEvent) {
  return event;
}
