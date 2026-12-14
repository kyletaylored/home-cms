import { describe, it, expect, vi, afterEach } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarEvents } from "@/lib/db/schema";

const authMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/middleware", () => ({ requireAuth: authMock }));

import { GET } from "./route";

const created: string[] = [];

async function insertEvent(values: Partial<typeof calendarEvents.$inferInsert> & { title: string }) {
  const id = randomUUID();
  created.push(id);
  await db.insert(calendarEvents).values({
    id,
    startAt: "2042-03-05T18:00:00",
    endAt: "2042-03-05T19:00:00",
    ...values,
  });
  return id;
}

afterEach(async () => {
  for (const id of created.splice(0)) await db.delete(calendarEvents).where(eq(calendarEvents.id, id));
  authMock.mockReset();
});

const req = (query = "") => new NextRequest(`http://localhost/api/calendar-events/export${query}`);

describe("GET /api/calendar-events/export", () => {
  it("rejects unauthenticated requests", async () => {
    authMock.mockResolvedValue(NextResponse.json({ data: null, error: { code: "UNAUTHORIZED", message: "No token" } }, { status: 401 }));
    const res = await GET(req());
    expect(res.status).toBe(401);
  });

  it("rejects a household_member with 403 FORBIDDEN", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", role: "household_member" } });
    const res = await GET(req());
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("FORBIDDEN");
  });

  it("lets an admin download the file", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", role: "admin" } });
    const res = await GET(req("?start=2042-03-05&end=2042-03-05"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/calendar");
  });

  it("returns a text/calendar file with a VEVENT per live standalone event", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", role: "family_manager" } });
    const tag = randomUUID().slice(0, 8);
    const liveId = await insertEvent({ title: `Dentist, ${tag}`, location: "Main St\; Suite 2" });
    await insertEvent({ title: `Deleted ${tag}`, deletedAt: "2042-03-01T00:00:00Z" });
    await insertEvent({ title: `Meal ${tag}`, sourceType: "meal_plan_entry", sourceId: "x" });
    await insertEvent({ title: `Holiday ${tag}`, allDay: 1, startAt: "2042-03-06T00:00:00", endAt: "2042-03-06T23:59:00" });

    const res = await GET(req("?start=2042-03-05&end=2042-03-06"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/calendar");
    expect(res.headers.get("content-disposition")).toContain(".ics");

    const text = await res.text();
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(text).toContain("BEGIN:VEVENT");
    expect(text).toContain(`UID:${liveId}@home-cms`);
    expect(text).toContain(`SUMMARY:Dentist\\, ${tag}`);
    expect(text).toContain("DTSTART:20420305T180000");
    expect(text).toContain("LOCATION:Main St\\; Suite 2");
    expect(text).toContain("DTSTART;VALUE=DATE:20420306");
    expect(text).toContain("DTEND;VALUE=DATE:20420307");
    expect(text).not.toContain(`Deleted ${tag}`);
    expect(text).not.toContain(`Meal ${tag}`);
  });

  it("sets no-store caching", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", role: "family_manager" } });
    const res = await GET(req("?start=2042-03-05&end=2042-03-05"));
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("rejects malformed start/end with a 400 envelope", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", role: "family_manager" } });
    const res = await GET(req("?start=tomorrow"));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.data).toBeNull();
    expect(json.error.code).toBe("VALIDATION_ERROR");
    expect((await GET(req("?end=2042-3-5"))).status).toBe(400);
  });

  it("exports Google-shaped rows: offset times as UTC, bare-date all-day with exclusive end", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", role: "family_manager" } });
    const tag = randomUUID().slice(0, 8);
    await insertEvent({
      title: `Timed ${tag}`,
      startAt: "2042-03-05T16:00:00-05:00",
      endAt: "2042-03-05T17:30:00-05:00",
    });
    await insertEvent({ title: `Allday ${tag}`, allDay: 1, startAt: "2042-03-05", endAt: "2042-03-06" });
    const text = await (await GET(req("?start=2042-03-05&end=2042-03-05"))).text();
    expect(text).toContain("DTSTART:20420305T210000Z");
    expect(text).toContain("DTEND:20420305T223000Z");
    expect(text).toContain("DTSTART;VALUE=DATE:20420305");
    expect(text).toContain("DTEND;VALUE=DATE:20420306");
    expect(text).not.toContain("DTEND;VALUE=DATE:20420307");
  });
});
