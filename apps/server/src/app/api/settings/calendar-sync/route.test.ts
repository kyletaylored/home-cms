import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { scheduledJobs, users, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { signAccessToken } from "@/lib/auth/jwt";
import { FakeGoogleCalendar } from "@/test/fake-google-calendar";
import * as settingsRoute from "../route";
import { PUT } from "./route";

async function admin(googleRefreshToken: string | null = "refresh") {
  const id = randomUUID();
  await db.insert(users).values({
    id, name: "Alex", username: `sync-${id.slice(0, 8)}`, passwordHash: "x", role: "admin", googleRefreshToken,
  });
  return { id, token: await signAccessToken(id) };
}

function request(path: string, method: string, token: string, body: unknown) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
const put = (token: string, body: unknown) => PUT(request("/api/settings/calendar-sync", "PUT", token, body));

beforeEach(async () => {
  await db.delete(scheduledJobs);
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "0");
  await setSetting(SETTING_KEYS.GCAL_SYNC_CALENDAR_ID, "");
  await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, "");
  const google = new FakeGoogleCalendar();
  google.calendars.set("family", new Map());
  google.calendars.set("holidays", new Map()); // read-only
  google.install();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("PUT /api/settings/calendar-sync", () => {
  it("turns sync on with the admin's own calendar, and off again", async () => {
    const { id, token } = await admin();
    const on = await put(token, { enabled: true, calendarId: "family" });
    expect((await on.json()).data).toEqual({ enabled: true, calendarId: "family", ownerName: "Alex" });
    expect(await getSetting(SETTING_KEYS.GCAL_SYNC_USER_ID)).toBe(id);

    const off = await put(token, { enabled: false });
    expect((await off.json()).data).toMatchObject({ enabled: false, calendarId: "family" });
  });

  it.each([
    ["no calendar", { enabled: true }],
    ["a calendar they can only read", { enabled: true, calendarId: "holidays" }],
    ["someone else's calendar", { enabled: true, calendarId: "stranger" }],
  ])("refuses %s", async (_name, body) => {
    const { token } = await admin();
    expect((await put(token, body)).status).toBe(400);
    expect(await getSetting(SETTING_KEYS.GCAL_ENABLED)).toBe("0");
  });

  it("asks an admin without a Google connection to connect first", async () => {
    const { token } = await admin(null);
    const res = await put(token, { enabled: true, calendarId: "family" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatchObject({ code: "CALENDAR_ERROR" });
  });

  it("waits for a running sync before changing the calendar", async () => {
    const { token } = await admin();
    await db.insert(scheduledJobs).values({ id: "calendar-sync", lastStatus: "running" });
    expect((await put(token, { enabled: true, calendarId: "family" })).status).toBe(409);
  });

  it("holds off a new time zone while a sync is running, but not other settings", async () => {
    const { token } = await admin();
    const patch = (body: Record<string, string>) =>
      settingsRoute.PATCH(request("/api/settings", "PATCH", token, body));
    await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
    await db.insert(scheduledJobs).values({ id: "calendar-sync", lastStatus: "running" });
    expect((await patch({ household_timezone: "America/Chicago" })).status).toBe(409);
    expect((await patch({ household_timezone: "UTC" })).status).toBe(200);
    await db.delete(scheduledJobs);
    expect((await patch({ household_timezone: "America/Chicago" })).status).toBe(200);
    await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
  });

  it("is the only way to set the account and the calendar", async () => {
    const { token } = await admin();
    for (const key of [SETTING_KEYS.GCAL_SYNC_USER_ID, SETTING_KEYS.GCAL_SYNC_CALENDAR_ID]) {
      expect((await settingsRoute.PATCH(request("/api/settings", "PATCH", token, { [key]: "x" }))).status).toBe(400);
    }
  });
});
