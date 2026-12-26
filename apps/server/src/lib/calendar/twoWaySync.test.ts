import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  calendarSyncConflicts,
  familyMembers,
  googleCalendarSyncState,
  mealPlanEntries,
  mealPlans,
  SETTING_KEYS,
  tasks,
  users,
} from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { FakeGoogleCalendar } from "@/test/fake-google-calendar";
import { addDays } from "./dateRange";
import { syncWeekToCalendar } from "./sync";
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
    expect(await shownHere()).toHaveLength(0);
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
