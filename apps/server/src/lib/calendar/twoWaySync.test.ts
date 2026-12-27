import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  calendarSyncConflicts,
  familyMembers,
  googleCalendarSyncState,
  mealPlanEntries,
  mealPlans,
  recipes,
  SETTING_KEYS,
  settings,
  tasks,
  users,
} from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { FakeGoogleCalendar } from "@/test/fake-google-calendar";
import { addDays } from "./dateRange";
import { syncWeekToCalendar } from "./sync";
import { followTimeZone } from "./followTimeZone";
import { runSyncCycle } from "./syncEngine";
import { turnOffCalendarSync, turnOnCalendarSync } from "./syncSettings";
import { createRecipe } from "@/test/fixtures";

const ZONE = "America/Chicago";
const day = (offset: number) => addDays(new Date().toISOString().slice(0, 10), offset);
/** Edits made "later" need a later millisecond than the sync before them. */
const later = () => new Promise((resolve) => setTimeout(resolve, 5));

let google: FakeGoogleCalendar;
let ownerId: string;
let memberId: string;

async function linkedUser() {
  const id = randomUUID();
  await db.insert(users).values({
    id, name: "Owner", username: `owner-${id.slice(0, 8)}`, passwordHash: "x", role: "admin", googleRefreshToken: "refresh",
  });
  return id;
}

async function addHere(title: string, date = day(2), extra: Partial<typeof calendarEvents.$inferInsert> = {}) {
  const id = randomUUID();
  await db.insert(calendarEvents).values({
    id, title, startAt: `${date}T16:00:00`, endAt: `${date}T17:00:00`, createdByMemberId: memberId,
    updatedAt: new Date().toISOString(), ...extra,
  });
  return id;
}

async function editHere(id: string, fields: Partial<typeof calendarEvents.$inferInsert>) {
  await db.update(calendarEvents).set({ updatedAt: new Date().toISOString(), ...fields }).where(eq(calendarEvents.id, id));
}

const here = (id: string) => db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, id) });
const shownHere = async () => (await db.select().from(calendarEvents)).filter((event) => !event.deletedAt);
const timed = (date: string, from = "21:00", to = "22:00") => ({
  start: { dateTime: `${date}T${from}:00Z` },
  end: { dateTime: `${date}T${to}:00Z` },
});

async function sync(now?: Date) {
  await later();
  const result = await runSyncCycle(now);
  await later();
  return result;
}

beforeEach(async () => {
  for (const table of [calendarSyncConflicts, calendarEvents, googleCalendarSyncState, tasks, mealPlanEntries, mealPlans]) {
    await db.delete(table);
  }
  await db.delete(familyMembers);
  await db.delete(users);
  await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, ZONE);
  await setSetting(SETTING_KEYS.GCAL_SYNC_CALENDAR_ID, "");
  await setSetting(SETTING_KEYS.GCAL_SYNC_USER_ID, "");
  await setSetting(SETTING_KEYS.GCAL_SYNC_TIME_ZONE, "");
  await setSetting(SETTING_KEYS.GCAL_CALENDAR_ID, "primary");
  google = new FakeGoogleCalendar();
  google.install();
  ownerId = await linkedUser();
  memberId = randomUUID();
  await db.insert(familyMembers).values({ id: memberId, name: "Owner", userId: ownerId });
  await turnOnCalendarSync(ownerId, "family");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("two-way sync", () => {
  it("copies events both ways, in the household's time zone, and then has nothing left to do", async () => {
    const id = await addHere("Piano");
    google.edit("g-soccer", { summary: "Soccer", ...timed("2042-07-15") });
    google.edit("g-camp", { summary: "Camp", start: { date: day(3) }, end: { date: day(5) } });
    google.edit("g-swim", { summary: "Swimming", ...timed(day(4), "18:30", "19:00") });

    expect(await sync()).toEqual({ ran: true, reason: "pulled 2, pushed 1" });

    const events = await shownHere();
    expect(events.map((event) => event.title).sort()).toEqual(["Camp", "Piano", "Swimming"]); // Soccer is years away
    expect(events.find((event) => event.title === "Camp")).toMatchObject({ allDay: 1, startAt: day(3), endAt: day(5) });
    const swim = events.find((event) => event.title === "Swimming")!;
    expect(swim.startAt).toMatch(new RegExp(`^${day(4)}T1[23]:30:00$`)); // 18:30 UTC in Chicago, by season
    const piano = google.find("Piano")!;
    expect(new Date(piano.start!.dateTime!).toLocaleString("sv-SE", { timeZone: ZONE })).toBe(`${day(2)} 16:00:00`);
    expect((await here(id))!.googleEventId).toBe(piano.id);

    expect(await sync()).toEqual({ ran: true, reason: "pulled 0, pushed 0" });
    expect(await sync()).toEqual({ ran: true, reason: "pulled 0, pushed 0" });
    expect(google.events()).toHaveLength(4);
  });

  it("never deletes a copy someone made in Google of an event that was deleted here", async () => {
    const id = await addHere("Dentist");
    await sync();
    const { extendedProperties } = google.find("Dentist")!;
    google.edit("g-copy", { summary: "Dentist check-up", extendedProperties, ...timed(day(100)) });
    google.edit("g-private", { summary: "Dentist bill", extendedProperties, visibility: "private", ...timed(day(3)) });
    await sync();
    await editHere(id, { deletedAt: new Date().toISOString() });
    await sync();
    // Full reads: one that meets the private copy again, and one when the other comes within 60 days.
    for (const ahead of [0, 60]) {
      await db.update(googleCalendarSyncState).set({ syncToken: null });
      await sync(new Date(Date.now() + ahead * 86_400_000));
    }
    expect(google.events().map((event) => event.summary).sort()).toEqual(["Dentist bill", "Dentist check-up"]);
    expect((await shownHere()).map((event) => event.title)).toEqual(["Dentist check-up"]);
  });

  it("never changes or deletes a whole series that someone made from our event in Google", async () => {
    const id = await addHere("Piano");
    const other = await addHere("Swimming");
    await sync();
    const piano = google.find("Piano")!.id;
    google.edit(piano, { recurrence: ["RRULE:FREQ=WEEKLY"] });
    await sync();
    expect((await shownHere()).filter((event) => event.title === "Piano")).toHaveLength(4);
    expect((await here(id))!.googleEventId).toBe(`${piano}_0`);
    await editHere(id, { deletedAt: new Date().toISOString() });
    await sync();
    expect(google.events().filter((event) => event.summary === "Piano")).toHaveLength(3);

    // It became a series on another day, and the change here is made before a sync has seen that.
    const swimming = google.find("Swimming")!.id;
    await editHere(other, { deletedAt: new Date().toISOString() });
    google.edit(swimming, { recurrence: ["RRULE:FREQ=WEEKLY"], ...timed(day(5)) });
    await sync();
    expect(google.events().find((event) => event.id === swimming)).toBeDefined();
  });

  it("makes no second event far ahead when Google's answer got lost", async () => {
    await addHere("Birthday", day(150));
    google.loseNextReply = true;
    await expect(sync()).rejects.toThrow("fetch failed");
    await sync();
    expect(google.events()).toHaveLength(1);
    expect((await shownHere())[0]!.googleEventId).toBe(google.events()[0]!.id);
  });

  it("looks past an empty first page for an event whose answer got lost", async () => {
    await addHere("Birthday", day(150));
    google.loseNextReply = true;
    await expect(sync()).rejects.toThrow("fetch failed");
    google.emptyFirstPage = true;
    await sync();
    expect(google.events()).toHaveLength(1);
  });

  it("never takes a copy someone made in Google for the event that was deleted there", async () => {
    const id = await addHere("Dentist");
    await sync();
    const original = google.find("Dentist")!;
    google.edit("g-copy", { summary: "Dentist check-up", extendedProperties: original.extendedProperties, ...timed(day(100)) });
    await sync();
    google.remove(original.id);
    await editHere(id, { title: "Dentist at 5" });
    await sync();
    await sync();
    const days = google.events().map((event) => [event.summary, event.start!.dateTime!.slice(0, 10)]);
    expect(days.sort()).toEqual([["Dentist at 5", day(2)], ["Dentist check-up", day(100)]]);
  });

  it("compares first when an event was edited in Google and no sync has read that", async () => {
    const id = await addHere("Birthday", day(100));
    await sync();
    google.edit(google.find("Birthday")!.id, timed(day(110)));
    await db.update(googleCalendarSyncState).set({ syncToken: null }); // too far ahead for the full read
    await later();
    await editHere(id, { title: "Birthday party" });
    await sync();
    expect(await db.select().from(calendarSyncConflicts)).toMatchObject([{ keptSide: "local" }]);

    await editHere(id, { title: "Party" });
    await later();
    google.edit((await here(id))!.googleEventId!, { summary: "Birthday", ...timed(day(110)) });
    await db.update(googleCalendarSyncState).set({ syncToken: null });
    await sync();
    expect(google.events()).toMatchObject([{ summary: "Birthday", start: { dateTime: `${day(110)}T21:00:00Z` } }]);
    expect((await here(id))!.startAt).toContain(day(110));
  });

  it("sends an edit to the right event of a far-off series that no sync has read", async () => {
    const ours = await addHere("Birthday", day(100));
    google.edit("g-trip", { summary: "Trip", ...timed(day(3)) });
    await sync();
    const trip = (await shownHere()).find((event) => event.title === "Trip")!;
    google.edit("g-trip", timed(day(120)));
    await sync();
    const birthday = google.find("Birthday")!.id;
    for (const id of [birthday, "g-trip"]) google.edit(id, { recurrence: ["RRULE:FREQ=WEEKLY"] });
    await db.update(googleCalendarSyncState).set({ syncToken: null });
    await later();
    await editHere(ours, { title: "Birthday party" });
    await editHere(trip.id, { title: "Trip to the sea" });
    await sync();
    expect((await here(ours))!.googleEventId).toBe(`${birthday}_0`);
    expect((await here(trip.id))!.googleEventId).toBe("g-trip_0");
    expect(google.events().map((event) => event.summary).sort()).toEqual(
      ["Birthday", "Birthday", "Birthday", "Birthday party", "Trip", "Trip", "Trip", "Trip to the sea"],
    );
  });

  it("deletes one event of a far-off series, and never the series when the time zone changes meanwhile", async () => {
    const id = await addHere("Concert", day(100), { startAt: `${day(100)}T21:00:00`, endAt: `${day(100)}T22:00:00` });
    await sync();
    const series = google.find("Concert")!.id;
    google.edit(series, { recurrence: ["RRULE:FREQ=WEEKLY"] });
    await db.update(googleCalendarSyncState).set({ syncToken: null });
    await editHere(id, { deletedAt: new Date().toISOString() });
    const answer = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.includes("/instances")) await followTimeZone("Europe/London");
      return answer(url, init);
    });
    await sync();
    expect(google.events()).toMatchObject([{ id: series }]);

    vi.stubGlobal("fetch", answer);
    await sync();
    expect(google.events().map((event) => event.id)).toEqual([`${series}_1`, `${series}_2`, `${series}_3`]);
  });

  it("still deletes an event that was edited in Google just before", async () => {
    const id = await addHere("Birthday", day(100));
    await sync();
    google.edit(google.find("Birthday")!.id, { summary: "Party" });
    await db.update(googleCalendarSyncState).set({ syncToken: null });
    await editHere(id, { deletedAt: new Date().toISOString() });
    await sync();
    expect(google.events()).toHaveLength(0);
  });

  it("goes on past an event with a date that can't be read", async () => {
    await addHere("Odd", "2099-99-99", { startAt: "2099-99-99", endAt: "2099-99-99", allDay: 1 });
    await addHere("Piano");
    expect((await sync()).reason).toBe("pulled 0, pushed 1, 1 not accepted by Google");
  });

  it("moves synced events as soon as the time zone is saved, and leaves past ones alone in Google", async () => {
    google.edit("g-soccer", { summary: "Soccer", ...timed(day(2)) });
    const past = await addHere("Piano");
    await sync();
    await db.update(calendarEvents).set({ startAt: `${day(-9)}T16:00:00`, endAt: `${day(-9)}T17:00:00` }).where(eq(calendarEvents.id, past));
    await sync();
    await followTimeZone("UTC");
    await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
    expect((await shownHere()).find((event) => event.title === "Soccer")!.startAt).toBe(`${day(2)}T21:00:00`);
    expect((await sync()).reason).toBe("pulled 0, pushed 0");
  });

  it("makes no second event when Google's answer got lost", async () => {
    await addHere("Piano");
    google.loseNextReply = true;
    await expect(sync()).rejects.toThrow("fetch failed");
    await sync();
    await sync();
    expect(google.events()).toHaveLength(1);
    expect(await shownHere()).toHaveLength(1);
  });

  it("sends an edit made after a first sync that stopped halfway", async () => {
    const id = await addHere("Piano");
    await addHere("Swimming");
    const insert = google.edit.bind(google);
    vi.spyOn(google, "edit").mockImplementationOnce((...args) => {
      google.refusals.set("POST", { status: 429, reason: "rateLimitExceeded" });
      return insert(...args);
    });
    await expect(sync()).rejects.toThrow("429");
    google.refusals.clear();
    expect(google.events()).toHaveLength(1);
    await editHere(id, { title: "Piano exam" });
    await sync();
    expect(google.events().map((event) => event.summary).sort()).toEqual(["Piano exam", "Swimming"]);
  });

  it("notices an event that moved far away or was removed just before a full read", async () => {
    google.edit("g-dentist", { summary: "Dentist", ...timed(day(2)) });
    google.edit("g-gone", { summary: "Gone", ...timed(day(3)) });
    await sync();
    google.edit("g-dentist", timed(day(120)));
    google.calendars.get("family")!.delete("g-gone");
    // Google no longer takes the sync token, so all there is to go on is a full read.
    await db.update(googleCalendarSyncState).set({ syncToken: null });
    await sync();
    expect(await shownHere()).toMatchObject([{ title: "Dentist", startAt: expect.stringContaining(day(120)) }]);
  });

  it("follows a change of the household's time zone without moving events in Google", async () => {
    await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
    google.edit("g-soccer", { summary: "Soccer", ...timed(day(2), "21:00", "22:00") });
    google.edit("g-camp", { summary: "Camp", start: { date: day(3) }, end: { date: day(4) } });
    const mine = await addHere("Piano"); // someone typed 16:00
    await sync();
    const soccer = (await shownHere()).find((event) => event.title === "Soccer")!;
    expect(soccer.startAt).toBe(`${day(2)}T21:00:00`);

    await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "America/Phoenix"); // always seven hours behind UTC
    await sync();
    expect((await here(soccer.id))!.startAt).toBe(`${day(2)}T14:00:00`);
    await editHere(soccer.id, { title: "Soccer final" });
    await sync();
    expect(google.find("Soccer final")!.start!.dateTime).toBe(`${day(2)}T21:00:00.000Z`);
    expect((await here(mine))!.startAt).toBe(`${day(2)}T16:00:00`);
    expect(google.find("Piano")!.start!.dateTime).toBe(`${day(2)}T23:00:00.000Z`);
    expect(google.find("Camp")!.start).toEqual({ date: day(3) });
    expect((await sync()).reason).toBe("pulled 0, pushed 0");
  });

  it("sends an event made after the first sync, also with SQLite's own timestamp", async () => {
    await sync();
    const now = new Date().toISOString();
    await addHere("Dentist", day(2), { updatedAt: now.slice(0, 19).replace("T", " ") });
    await sync();
    expect(google.find("Dentist")).toBeDefined();
  });

  it("carries later edits both ways, including cleared fields and a change to all day", async () => {
    const id = await addHere("Piano", day(2), { location: "School", description: "Bring music" });
    await sync();
    const googleId = google.find("Piano")!.id;

    await editHere(id, { location: null, allDay: 1, startAt: `${day(2)}T00:00:00`, endAt: `${day(2)}T23:59:00` });
    await sync();
    expect(google.find("Piano")).toMatchObject({ location: null, start: { date: day(2) }, end: { date: day(3) } });

    google.edit(googleId, { summary: "Piano exam", ...timed(day(6)) });
    await sync();
    expect(await here(id)).toMatchObject({ title: "Piano exam", allDay: 0 });
    expect((await here(id))!.startAt.slice(0, 10)).toBe(day(6));
    expect(await db.select().from(calendarSyncConflicts)).toHaveLength(0);
  });

  it("carries deletions both ways", async () => {
    const mine = await addHere("Mine");
    google.edit("g-theirs", { summary: "Theirs", ...timed(day(2)) });
    await sync();

    google.remove((await here(mine))!.googleEventId!);
    const theirs = (await shownHere()).find((event) => event.title === "Theirs")!;
    await editHere(theirs.id, { deletedAt: new Date().toISOString() });
    await sync();

    expect(await shownHere()).toHaveLength(0);
    expect(google.events()).toHaveLength(0);
    await sync();
    expect(google.events()).toHaveLength(0);
  });

  it("tries a deletion again when Google couldn't be reached", async () => {
    const id = await addHere("Mine");
    await sync();
    await editHere(id, { deletedAt: new Date().toISOString() });
    google.refusals.set("DELETE", { status: 503, reason: "backendError" });
    await expect(sync()).rejects.toThrow("503");
    google.refusals.clear();
    await sync();
    expect(google.events()).toHaveLength(0);
  });

  it("sends the Home CMS version to Google when it is the newer one", async () => {
    const id = await addHere("Piano");
    await sync();
    google.edit(google.find("Piano")!.id, { summary: "Google's title" });
    await later();
    await editHere(id, { title: "Our title" });
    await sync();

    expect((await here(id))!.title).toBe("Our title");
    expect(google.events().map((event) => event.summary)).toEqual(["Our title"]);
    expect(await db.select().from(calendarSyncConflicts)).toMatchObject([{ keptSide: "local" }]);
    await sync();
    expect(await db.select().from(calendarSyncConflicts)).toHaveLength(1);
  });

  it("takes Google's version when that is the newer one", async () => {
    const id = await addHere("Piano");
    await sync();
    await editHere(id, { title: "Our title" });
    await later();
    google.edit((await here(id))!.googleEventId!, { summary: "Google's title" });
    await sync();
    expect((await here(id))!.title).toBe("Google's title");
    expect(google.events().map((event) => event.summary)).toEqual(["Google's title"]);
    expect(await db.select().from(calendarSyncConflicts)).toMatchObject([{ keptSide: "google" }]);
  });

  it("puts an event back in Google when it was edited here and deleted there", async () => {
    const id = await addHere("Piano");
    await sync();
    google.remove((await here(id))!.googleEventId!);
    await editHere(id, { title: "Piano at 5" });
    await sync();
    expect((await here(id))!.deletedAt).toBeNull();
    expect(google.events().map((event) => event.summary)).toEqual(["Piano at 5"]);
  });

  it("picks up an event that was too far away at first, once it comes near", async () => {
    google.edit("g-far", { summary: "Wedding", ...timed(day(75)) });
    await sync();
    expect(await shownHere()).toHaveLength(0);
    await db.update(googleCalendarSyncState).set({ lastFullSyncAt: "2020-01-01T00:00:00.000Z" }); // a day has passed
    await sync(new Date(Date.now() + 20 * 86_400_000));
    expect((await shownHere()).map((event) => event.title)).toEqual(["Wedding"]);
  });

  it("keeps private events out, and takes one away that becomes private", async () => {
    google.edit("g-secret", { summary: "Surprise party", visibility: "private", ...timed(day(2)) });
    google.edit("g-open", { summary: "Lunch", ...timed(day(2)) });
    await sync();
    expect((await shownHere()).map((event) => event.title)).toEqual(["Lunch"]);
    google.edit("g-open", { visibility: "private" });
    await sync();
    expect(await shownHere()).toHaveLength(0);
    await sync();
    expect(google.events()).toHaveLength(2);
  });

  it("goes on past an event Google won't change, but stops when Google refuses everything", async () => {
    google.edit("g-invite", { summary: "Invitation", ...timed(day(2)) });
    await sync();
    const invite = (await shownHere())[0]!;
    await editHere(invite.id, { title: "Changed" });
    await addHere("Piano");
    google.refusals.set("PATCH g-invite", { status: 403, reason: "forbiddenForNonOrganizer" });
    expect((await sync()).reason).toBe("pulled 0, pushed 1, 1 not accepted by Google");
    expect(google.find("Piano")).toBeDefined();

    await addHere("Later");
    google.refusals.set("POST", { status: 403, reason: "rateLimitExceeded" });
    await expect(sync()).rejects.toThrow("rateLimitExceeded");
    google.refusals.clear();
    await sync();
    expect(google.find("Later")).toBeDefined();
    expect(google.find("Changed")).toBeDefined(); // tried again each time, so nothing is lost
  });

  it("stops when the calendar became read-only, and sends the edits once it isn't", async () => {
    const id = await addHere("Piano");
    await sync();
    await editHere(id, { title: "Piano exam" });
    google.refusals.set("PATCH", { status: 403, reason: "requiredAccessLevel" });
    await expect(sync()).rejects.toThrow("requiredAccessLevel");
    google.refusals.clear();
    await sync();
    expect(google.find("Piano exam")).toBeDefined();
  });

  it("keeps a past event out of Google that has a link from before there were snapshots", async () => {
    await addHere("Last year", day(-300), { googleEventId: "g-old" });
    await sync();
    expect(google.events()).toHaveLength(0);
  });

  it("leaves events that were over before sync was turned on out of Google", async () => {
    await addHere("Last year", day(-300));
    await sync();
    expect(google.events()).toHaveLength(0);
  });
});

describe("meals and tasks", () => {
  async function planDinner(freeformLabel: string, extra: Partial<typeof mealPlanEntries.$inferInsert> = {}) {
    // Tomorrow, as a week and a day in it.
    const date = day(1);
    const dayOfWeek = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
    const planId = randomUUID();
    await db.insert(mealPlans).values({ id: planId, weekStart: addDays(date, -dayOfWeek) });
    const id = randomUUID();
    await db.insert(mealPlanEntries).values({
      id, planId, dayOfWeek, mealSlot: "dinner", entryKind: "freeform", freeformLabel, ...extra,
    });
    return id;
  }

  it("sends them at the right time and follows changes in Home CMS", async () => {
    const mealId = await planDinner("Tacos");
    await db.insert(tasks).values({ id: "t-1", title: "Return books", dueAt: `${day(2)}T09:00:00` });
    await sync();
    const localTime = (title: string) =>
      new Date(google.find(title)!.start!.dateTime!).toLocaleString("sv-SE", { timeZone: ZONE });
    expect(localTime("Tacos")).toBe(`${day(1)} 18:30:00`);
    expect(localTime("Return books")).toBe(`${day(2)} 09:00:00`);

    await db.update(mealPlanEntries).set({ freeformLabel: "Pizza" }).where(eq(mealPlanEntries.id, mealId));
    await db.update(tasks).set({ dueAt: `${day(4)}T09:00:00` });
    await sync();
    expect(google.events().map((event) => event.summary).sort()).toEqual(["Pizza", "Return books"]);
    expect(localTime("Return books")).toBe(`${day(4)} 09:00:00`);

    await db.delete(mealPlanEntries);
    await db.delete(tasks);
    await sync();
    expect(google.events()).toHaveLength(0);
  });

  it("puts a meal back the way it is in the planner when it is edited in Google, once", async () => {
    await planDinner("Tacos");
    await sync();
    google.edit(google.find("Tacos")!.id, { summary: "Sushi" });
    await sync();
    expect(google.events().map((event) => event.summary)).toEqual(["Tacos"]);
    expect((await sync()).reason).toBe("pulled 0, pushed 0");
  });

  it("doesn't bring a meal back that was deleted in Google", async () => {
    await planDinner("Tacos");
    await sync();
    google.remove(google.find("Tacos")!.id);
    await sync();
    await sync();
    expect(google.events()).toHaveLength(0);
  });

  it("sends a task again that lost its date and got the same one back", async () => {
    const dueAt = `${day(2)}T09:00:00`;
    await db.insert(tasks).values({ id: "t-2", title: "Return books", dueAt });
    await sync();
    await db.update(tasks).set({ dueAt: null });
    await sync();
    expect(google.events()).toHaveLength(0);
    await db.update(tasks).set({ dueAt });
    await sync();
    expect(google.events().map((event) => event.summary)).toEqual(["Return books"]);
  });

  it("leaves a copy of a task alone when the task gets another date", async () => {
    await db.insert(tasks).values({ id: "t-4", title: "Return books", dueAt: `${day(2)}T09:00:00` });
    await sync();
    const { extendedProperties } = google.find("Return books")!;
    google.edit("g-copy", { summary: "Return more books", extendedProperties, ...timed(day(20)) });
    await sync();
    await db.update(tasks).set({ dueAt: null });
    await sync();
    await db.update(tasks).set({ dueAt: `${day(3)}T09:00:00` });
    await sync();
    await sync();
    const days = google.events().map((event) => [event.summary, event.start!.dateTime!.slice(0, 10)]);
    expect(days.sort()).toEqual([["Return books", day(3)], ["Return more books", day(20)]]);
  });

  it("leaves a copy of a meal alone that is edited after the meal was deleted in Google", async () => {
    await planDinner("Tacos");
    await sync();
    const original = google.find("Tacos")!;
    google.remove(original.id);
    await sync();
    google.edit("g-copy", { summary: "Taco party", extendedProperties: original.extendedProperties, ...timed(day(20)) });
    await sync();
    expect(google.events()).toMatchObject([{ summary: "Taco party", start: { dateTime: `${day(20)}T21:00:00Z` } }]);
  });

  it("moves no event of a series someone made from a dinner, on another day", async () => {
    await planDinner("Tacos");
    await sync();
    const series = google.find("Tacos")!.id;
    google.edit(series, { recurrence: ["RRULE:FREQ=WEEKLY"], ...timed(day(3)) });
    for (const calendar of ["work", "family"]) {
      await turnOnCalendarSync(ownerId, calendar);
      await sync();
      await sync();
    }
    expect(google.events().find((event) => event.id === series)).toMatchObject({
      recurrence: ["RRULE:FREQ=WEEKLY"],
      start: { dateTime: `${day(3)}T21:00:00Z` },
    });
  });

  it("never deletes a series someone made from a dinner that is then published", async () => {
    const recipeId = await createRecipe({ name: "Lasagna" });
    await planDinner("", { entryKind: "recipe", recipeId, freeformLabel: null });
    await sync();
    const series = google.find("Lasagna")!.id;
    await setSetting(SETTING_KEYS.GCAL_CALENDAR_ID, "family");
    await syncWeekToCalendar((await db.select().from(mealPlans))[0]!.weekStart, ownerId);
    google.edit(series, { recurrence: ["RRULE:FREQ=WEEKLY"] }); // listed after the published one
    const calendar = google.calendars.get("family")!;
    const first = calendar.get(series)!;
    calendar.delete(series);
    calendar.set(series, first);
    await sync();
    expect(google.events().find((event) => event.id === series)?.recurrence).toBeDefined();
  });

  it("keeps dinners in the synced calendar when they are published to another one", async () => {
    const recipeId = await createRecipe({ name: "Lasagna" });
    await planDinner("", { entryKind: "recipe", recipeId, freeformLabel: null });
    await sync();
    const plan = (await db.select().from(mealPlans))[0]!;
    await syncWeekToCalendar(plan.weekStart, ownerId);
    await sync();
    await sync();
    expect(google.events("primary")).toHaveLength(1);
    expect(google.events("family").map((event) => event.summary)).toEqual(["Lasagna"]);
  });

  it("removes a published dinner that is taken off the plan, and doesn't take it for a new event", async () => {
    const recipeId = await createRecipe({ name: "Lasagna" });
    await planDinner("", { entryKind: "recipe", recipeId, freeformLabel: null });
    await setSetting(SETTING_KEYS.GCAL_CALENDAR_ID, "family");
    const plan = (await db.select().from(mealPlans))[0]!;
    await syncWeekToCalendar(plan.weekStart, ownerId);
    await db.delete(mealPlanEntries); // before any sync has seen it
    await sync();
    expect(await shownHere()).toHaveLength(0);

    await planDinner("", { entryKind: "recipe", recipeId, freeformLabel: null });
    const plans = await db.select().from(mealPlans);
    google.calendars.get("family")!.clear();
    for (const { weekStart } of plans) await syncWeekToCalendar(weekStart, ownerId);
    await sync();
    expect(google.events()).toHaveLength(1);
    await db.delete(mealPlanEntries);
    await sync();
    expect(google.events()).toHaveLength(0);
  });

  it("shows a dinner once when it is also published from the planner", async () => {
    const recipeId = await createRecipe({ name: "Lasagna" });
    await planDinner("", { entryKind: "recipe", recipeId, freeformLabel: null });
    await sync();
    expect(google.events()).toHaveLength(1);
    await setSetting(SETTING_KEYS.GCAL_CALENDAR_ID, "family");
    const plan = (await db.select().from(mealPlans))[0]!;
    expect(await syncWeekToCalendar(plan.weekStart, ownerId)).toEqual({ synced: 1, failed: 0 });
    await sync();
    await sync();

    const events = google.events();
    expect(events).toHaveLength(1);
    expect(events[0]!.description).toContain("Ingredients to buy");
    // #222: 18:30 in the household's time zone, not in UTC.
    expect(new Date(events[0]!.start!.dateTime!).toLocaleString("sv-SE", { timeZone: ZONE })).toBe(`${day(1)} 18:30:00`);
    expect(await shownHere()).toMatchObject([{ sourceType: "meal_plan_entry", title: "Lasagna" }]);

    // It follows the planner from now on, and keeps its shopping list.
    await db.update(recipes).set({ name: "Veggie lasagna" }).where(eq(recipes.id, recipeId));
    await sync();
    expect(google.events()).toMatchObject([{ summary: "Veggie lasagna", description: expect.stringContaining("Ingredients") }]);
  });
});

describe("turning sync on and off", () => {
  it("makes no duplicates when it is turned off and on again", async () => {
    const id = await addHere("Piano");
    google.edit("g-lunch", { summary: "Lunch", ...timed(day(2)) });
    await sync();
    await turnOffCalendarSync();
    expect(await sync()).toEqual({ ran: false, reason: "disabled" });
    await editHere(id, { title: "Piano exam" });
    await turnOnCalendarSync(ownerId, "family");
    await sync();
    expect(google.events().map((event) => event.summary).sort()).toEqual(["Lunch", "Piano exam"]);
    expect(await shownHere()).toHaveLength(2);
  });

  it("starts over with another calendar, and leaves the old one as it is", async () => {
    await addHere("Piano");
    google.edit("g-lunch", { summary: "Lunch", ...timed(day(2)) });
    await sync();
    google.edit("g-work", { summary: "Meeting", ...timed(day(2)) }, "work");
    await turnOnCalendarSync(ownerId, "work");
    await sync();
    expect((await shownHere()).map((event) => event.title).sort()).toEqual(["Meeting", "Piano"]);
    expect(google.events("work").map((event) => event.summary).sort()).toEqual(["Meeting", "Piano"]);
    expect(google.events("family").map((event) => event.summary).sort()).toEqual(["Lunch", "Piano"]);
  });

  it("finds its own events again when the first calendar is chosen once more", async () => {
    await addHere("Piano");
    await db.insert(tasks).values({ id: "t-3", title: "Return books", dueAt: `${day(2)}T09:00:00` });
    google.edit("g-lunch", { summary: "Lunch", ...timed(day(2)) });
    await sync();
    for (const calendar of ["work", "family"]) {
      await turnOnCalendarSync(ownerId, calendar);
      await sync();
      await sync();
    }
    expect((await shownHere()).map((event) => event.title).sort()).toEqual(["Lunch", "Piano", "Return books"]);
    expect(google.events("family").map((event) => event.summary).sort()).toEqual(["Lunch", "Piano", "Return books"]);
  });

  it("takes over what happened while another calendar was in use", async () => {
    await addHere("Birthday", day(100));
    const moved = await addHere("Piano");
    await sync();
    await turnOnCalendarSync(ownerId, "work");
    await sync();
    google.edit(google.find("Piano")!.id, timed(day(4)));
    await sync();
    await turnOnCalendarSync(ownerId, "family");
    await sync();
    await sync();
    expect(google.events("family").map((event) => event.summary).sort()).toEqual(["Birthday", "Piano"]);
    expect((await shownHere()).map((event) => event.title).sort()).toEqual(["Birthday", "Piano"]);
    expect((await here(moved))!.startAt).toContain(day(4));
    expect(await db.select().from(calendarSyncConflicts)).toMatchObject([{ keptSide: "google" }]);
  });

  it("finds a far-off event again that became a series", async () => {
    const id = await addHere("Birthday", day(100));
    await sync();
    const series = google.find("Birthday")!.id;
    google.edit(series, { recurrence: ["RRULE:FREQ=WEEKLY"] });
    for (const calendar of ["work", "family"]) {
      await turnOnCalendarSync(ownerId, calendar);
      await sync();
    }
    expect((await here(id))!.googleEventId).toBe(`${series}_0`);
    expect(google.events("family")).toHaveLength(1);
  });

  it("stays off after an upgrade, also for a household that had linked Google and the old setting on", async () => {
    await db.delete(settings).where(inArray(settings.key, [SETTING_KEYS.GCAL_SYNC_CALENDAR_ID, SETTING_KEYS.GCAL_SYNC_USER_ID]));
    await setSetting(SETTING_KEYS.GCAL_ENABLED, "1");
    await setSetting(SETTING_KEYS.GCAL_CALENDAR_ID, "family");
    await addHere("Piano");
    await addHere("Swimming", day(3), { googleEventId: "g-old" });
    const request = vi.spyOn(globalThis, "fetch");
    expect(await sync()).toEqual({ ran: false, reason: "no linked Google account" });
    expect(request).not.toHaveBeenCalled();
  });

  it("puts an edit made while another calendar was in use on the right day of a series", async () => {
    const id = await addHere("Piano", day(9));
    await sync();
    google.edit(google.find("Piano")!.id, { recurrence: ["RRULE:FREQ=WEEKLY"], ...timed(day(2)) });
    await turnOnCalendarSync(ownerId, "work");
    await sync();
    await editHere(id, { title: "Piano exam" });
    await turnOnCalendarSync(ownerId, "family");
    await sync();
    const days = google.events("family").map((event) => [event.summary, event.start!.dateTime!.slice(0, 10)]);
    expect(days.sort()).toEqual([["Piano", day(2)], ["Piano", day(16)], ["Piano", day(23)], ["Piano exam", day(9)]].sort());
  });

  it("keeps events of a removed family member when the calendar changes", async () => {
    await addHere("Piano");
    await sync();
    await db.delete(familyMembers);
    await turnOnCalendarSync(ownerId, "work");
    await sync();
    expect(google.find("Piano", "work")).toBeDefined();
    expect(await shownHere()).toHaveLength(1);
  });

  it("lets another admin take over the same calendar without losing a waiting edit", async () => {
    const id = await addHere("Piano");
    await sync();
    await editHere(id, { title: "Piano exam" });
    await turnOnCalendarSync(await linkedUser(), "family");
    await sync();
    expect(google.events().map((event) => event.summary)).toEqual(["Piano exam"]);
  });

  it("stops when the person whose account it uses is gone", async () => {
    await db.update(familyMembers).set({ userId: null });
    await db.delete(users).where(eq(users.id, ownerId));
    expect(await sync()).toEqual({ ran: false, reason: "no linked Google account" });
  });
});
