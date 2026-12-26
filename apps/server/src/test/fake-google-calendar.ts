import { vi } from "vitest";
import type { GoogleEvent } from "@/lib/calendar/googleCalendarApi";

type Stored = GoogleEvent & { id: string; updated: string; seq: number };
type Time = { date?: string | null; dateTime?: string | null; timeZone?: string };

/** "2042-07-15T16:00:00" in a time zone as a UTC instant, which is a form Google may answer with. */
function toInstant(value: string, timeZone: string): string {
  if (/(Z|[+-]\d{2}:\d{2})$/.test(value)) return new Date(value).toISOString();
  const guess = Date.parse(`${value}Z`);
  const shown = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "medium" }).format(guess);
  return new Date(guess - (Date.parse(`${shown.replace(" ", "T")}Z`) - guess)).toISOString();
}

/**
 * Google Calendar's REST API in memory, for whole-sync tests: sync tokens, a window for full reads, PATCH that keeps what
 * it isn't told about, and refusals. Stands in for `fetch`, so the app's own request code runs too.
 */
export class FakeGoogleCalendar {
  readonly calendars = new Map<string, Map<string, Stored>>();
  /** Status and reason to answer with, by "METHOD id" ("PATCH g-1") or "METHOD" alone. */
  readonly refusals = new Map<string, { status: number; reason: string }>();
  readonly requests: string[] = [];
  private seq = 0;
  private clock = 0;

  install() {
    vi.stubEnv("GOOGLE_CLIENT_ID", "client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => Promise.resolve(this.answer(new URL(url), init)));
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
    const [, calendarId, eventId] = /\/calendars\/([^/]+)\/events(?:\/(.+))?$/.exec(url.pathname)!.map(decodeURIComponent);
    this.requests.push(eventId ? `${method} ${eventId}` : method);
    const refusal = this.refusals.get(`${method} ${eventId}`) ?? this.refusals.get(method);
    if (refusal) {
      return Response.json({ error: { errors: [{ reason: refusal.reason }] } }, { status: refusal.status });
    }

    const calendar = this.calendar(calendarId);
    if (method === "GET") return this.list(calendar, url.searchParams);
    if (method === "POST") {
      const id = `g-${this.seq + 1}`;
      return this.save(calendarId, id, JSON.parse(String(init!.body)));
    }
    const event = calendar.get(eventId);
    if (!event || event.status === "cancelled") return new Response(null, { status: method === "DELETE" ? 410 : 404 });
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

  private list(calendar: Map<string, Stored>, params: URLSearchParams): Response {
    const token = params.get("syncToken");
    const items = [...calendar.values()].filter((event) => {
      if (token) return event.seq > Number(token);
      const start = event.start?.dateTime ?? event.start?.date ?? "";
      const end = event.end?.dateTime ?? event.end?.date ?? "";
      return end > params.get("timeMin")! && start < params.get("timeMax")!;
    });
    return Response.json({ items, nextSyncToken: String(this.seq) });
  }
}
