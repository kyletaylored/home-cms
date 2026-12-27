import { vi } from "vitest";
import type { GoogleEvent } from "@/lib/calendar/googleCalendarApi";
import { toInstant } from "@/lib/calendar/wallTime";

type Stored = GoogleEvent & { id: string; updated: string; seq: number };
type Time = { date?: string | null; dateTime?: string | null; timeZone?: string };

/**
 * Google Calendar's REST API in memory, for whole-sync tests: sync tokens, a window for full reads, PATCH that keeps what
 * it isn't told about, and refusals. Stands in for `fetch`, so the app's own request code runs too.
 */
export class FakeGoogleCalendar {
  readonly calendars = new Map<string, Map<string, Stored>>();
  /** Status and reason to answer with, by "METHOD id" ("PATCH g-1") or "METHOD" alone. */
  readonly refusals = new Map<string, { status: number; reason: string }>();
  /** The next event is made, but the answer never arrives. */
  loseNextReply = false;
  /** Google may answer a search with an empty page first. */
  emptyFirstPage = false;
  private seq = 0;
  private clock = 0;

  install() {
    vi.stubEnv("GOOGLE_CLIENT_ID", "client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => this.answer(new URL(url), init));
  }

  events(calendarId = "family"): Stored[] {
    return [...this.calendar(calendarId).values()].filter((event) => event.status !== "cancelled");
  }

  find(title: string, calendarId = "family") {
    return this.events(calendarId).find((event) => event.summary === title);
  }

  /** Someone adds or edits an event in Google. */
  edit(id: string, fields: Partial<GoogleEvent>, calendarId = "family"): Stored {
    const calendar = this.calendar(calendarId);
    const event = { status: "confirmed", ...calendar.get(id), ...fields, id, updated: this.now(), seq: ++this.seq } as Stored;
    calendar.set(id, event);
    return event;
  }

  remove(id: string, calendarId = "family") {
    this.edit(id, { status: "cancelled" }, calendarId);
  }

  private calendar(id: string) {
    if (!this.calendars.has(id)) this.calendars.set(id, new Map());
    return this.calendars.get(id)!;
  }

  private now(): string {
    this.clock = Math.max(this.clock + 1, Date.now());
    return new Date(this.clock).toISOString();
  }

  private answer(url: URL, init?: RequestInit): Response {
    const method = init?.method ?? "GET";
    if (url.hostname === "oauth2.googleapis.com") return Response.json({ access_token: "token" });
    if (url.pathname.endsWith("/calendarList")) {
      return Response.json({
        items: [...this.calendars.keys()].map((id) => ({ id, summary: id, accessRole: id === "holidays" ? "reader" : "owner" })),
      });
    }
    const [, calendarId, eventId] = /\/calendars\/([^/]+)\/events(?:\/(.+))?$/.exec(url.pathname)!.map((part) =>
      part ? decodeURIComponent(part) : "",
    );
    const refusal = this.refusals.get(`${method} ${eventId}`) ?? this.refusals.get(method);
    if (refusal) {
      return Response.json({ error: { errors: [{ reason: refusal.reason }] } }, { status: refusal.status });
    }

    const calendar = this.calendar(calendarId);
    if (method === "GET" && !eventId) return this.list(calendar, url.searchParams);
    if (eventId.endsWith("/instances")) {
      const series = calendar.get(eventId.split("/")[0]!);
      if (!series) return new Response(null, { status: 404 });
      const [from, to] = [url.searchParams.get("timeMin")!, url.searchParams.get("timeMax")!];
      const items = this.expand(series).filter((event) => {
        const start = event.start?.dateTime ?? event.start?.date ?? "";
        const end = event.end?.dateTime ?? event.end?.date ?? "";
        return end > from && start < to;
      });
      return Response.json({ items });
    }
    if (method === "POST") {
      const body = JSON.parse(String(init!.body));
      const id: string = body.id ?? `g-${this.seq + 1}`;
      if (!/^[0-9a-v]{5,1024}$/.test(id) && body.id) return new Response(null, { status: 400 });
      if (calendar.has(id)) return new Response(null, { status: 409 });
      const reply = this.save(calendarId, id, body);
      if (!this.loseNextReply) return reply;
      this.loseNextReply = false;
      throw new TypeError("fetch failed");
    }
    // Changing or deleting one event of a series makes it an exception. The fake keeps the others as events of their own.
    const series = calendar.get(eventId.split("_")[0]!);
    if (!calendar.has(eventId) && series?.recurrence) {
      for (const one of this.expand(series)) calendar.set(one.id, one);
      calendar.delete(series.id);
    }
    const event = calendar.get(eventId);
    if (!event) return new Response(null, { status: 404 });
    if (method === "GET") return Response.json(event);
    // Google keeps deleted events: deleting again is refused, and an edit is accepted but doesn't bring one back.
    if (event.status === "cancelled" && method === "DELETE") return new Response(null, { status: 410 });
    if (method === "DELETE") {
      this.remove(eventId, calendarId);
      return new Response(null, { status: 204 });
    }
    return this.save(calendarId, eventId, JSON.parse(String(init!.body)));
  }

  private save(calendarId: string, id: string, body: Record<string, unknown>): Response {
    const before = this.calendar(calendarId).get(id);
    const fields: Partial<GoogleEvent> = { ...body };
    for (const side of ["start", "end"] as const) {
      const time = { ...before?.[side], ...(body[side] as Time) } as Time;
      if (Boolean(time.date) === Boolean(time.dateTime)) return new Response(null, { status: 400 });
      fields[side] = time.date ? { date: time.date } : { dateTime: toInstant(time.dateTime!, time.timeZone ?? "UTC") };
    }
    return Response.json(this.edit(id, fields, calendarId));
  }

  /** A repeating event is listed as its events, here four weekly ones, and not as itself. */
  private expand({ recurrence, ...event }: Stored): Stored[] {
    if (!recurrence) return [event];
    const move = (time: Time, weeks: number) => {
      const at = new Date(time.dateTime ?? time.date!);
      at.setUTCDate(at.getUTCDate() + 7 * weeks);
      return time.date ? { date: at.toISOString().slice(0, 10) } : { dateTime: at.toISOString() };
    };
    return [0, 1, 2, 3].map((week) => ({
      ...event,
      id: `${event.id}_${week}`,
      recurringEventId: event.id,
      start: move(event.start as Time, week),
      end: move(event.end as Time, week),
    }));
  }

  private list(calendar: Map<string, Stored>, params: URLSearchParams): Response {
    const property = params.get("privateExtendedProperty");
    if (property) {
      if (this.emptyFirstPage && !params.get("pageToken")) return Response.json({ items: [], nextPageToken: "2" });
      const found = [...calendar.values()].filter(
        (event) => event.status !== "cancelled" && `homeCmsId=${event.extendedProperties?.private?.homeCmsId}` === property,
      );
      return Response.json({ items: found });
    }
    const token = params.get("syncToken");
    const items = [...calendar.values()].flatMap((event) => this.expand(event)).filter((event) => {
      if (token) return event.seq > Number(token);
      const start = event.start?.dateTime ?? event.start?.date ?? "";
      const end = event.end?.dateTime ?? event.end?.date ?? "";
      return end > params.get("timeMin")! && start < params.get("timeMax")!;
    });
    return Response.json({ items, nextSyncToken: String(this.seq) });
  }
}
