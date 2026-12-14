import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/**
 * Calendar journey (C5): create, edit and delete an event in each view (day, week, month, agenda), and check the
 * ICS export. Google sync is out of scope.
 *
 * What the app actually offers, and how this spec maps onto it:
 * - Create: the day and week views have a per-day "Add event on <day>" button. The month view opens the day view
 *   for the clicked date. The agenda view has no add control, so the agenda journey creates the event in the week
 *   view and then checks that the agenda lists it.
 * - Edit and delete: the web UI has neither, only PATCH and DELETE /api/calendar-events/[id]. Edit and delete are
 *   therefore driven through the API and then checked on the reloaded view. The UI gap is a `test.fail` per view.
 * - Export: no calendar .ics export exists (the only text/calendar route is the meal-plan export). That is a
 *   `test.fail` too.
 *
 * Shared database: each test uses its own random date in 2041 (days 14-23, so the month grid label is unique) and
 * unique titles. Every event is deleted again in `finally`.
 */

const id8 = () => randomUUID().slice(0, 8);
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const AUTH_STATE = "e2e/.auth/admin.json";

/** A date in 2041 whose day-of-month is 14-23, so the month grid's two-digit cell label is unique. */
function pickDate(): string {
  const month = 1 + Math.floor(Math.random() * 12);
  const day = 14 + Math.floor(Math.random() * 10);
  return `2041-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function weekdayOf(date: string): string {
  return WEEKDAY[new Date(`${date}T00:00:00Z`).getUTCDay()]!;
}

function addDaysIso(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function adminCookie(): string {
  const state = JSON.parse(readFileSync(AUTH_STATE, "utf8")) as { cookies: Array<{ name: string; value: string }> };
  return state.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
}

async function api<T>(
  baseURL: string | undefined,
  method: "GET" | "PATCH" | "POST" | "DELETE",
  path: string,
  data?: unknown,
): Promise<{ status: number; data: T | null; error: { message: string } | null }> {
  const res = await fetch(new URL(path, baseURL), {
    method,
    headers: { cookie: adminCookie(), ...(data === undefined ? {} : { "content-type": "application/json" }) },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const json = (await res.json()) as { data: T | null; error: { message: string } | null };
  return { status: res.status, data: json.data, error: json.error };
}

/** Looks up the event id for a title on a given date. Returns null when it has been deleted or never existed. */
async function findEventId(baseURL: string | undefined, date: string, title: string): Promise<string | null> {
  const { data } = await api<Array<{ id: string; title: string }>>(
    baseURL,
    "GET",
    `/api/calendar-events?start=${date}&end=${date}T23:59:59`,
  );
  return data?.find((event) => event.title === title)?.id ?? null;
}

/** Opens the add dialog from a day or week column, fills the title, and creates the event. */
async function createFromColumn(page: Page, date: string, title: string) {
  await page.getByRole("button", { name: `Add event on ${weekdayOf(date)}`, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Add event" })).toBeVisible();
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await expect(dialog.getByLabel("Date", { exact: true })).toHaveValue(date);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toBeHidden();
}

test.describe("calendar journey", () => {
  test("day view: creates an event from the day column, then edits and deletes it", async ({ page, baseURL }) => {
    const date = pickDate();
    const title = `Day ${id8()}`;
    const edited = `${title} edited`;
    try {
      await page.goto(`/calendar?view=day&date=${date}`);
      await page.waitForLoadState("networkidle");
      await createFromColumn(page, date, title);
      await expect(page.getByText(title, { exact: true })).toBeVisible();

      const id = await findEventId(baseURL, date, title);
      expect(id, "the created event is stored").toBeTruthy();
      expect((await api(baseURL, "PATCH", `/api/calendar-events/${id}`, { title: edited })).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeVisible();
      await expect(page.getByText(title, { exact: true })).toBeHidden();

      expect((await api(baseURL, "DELETE", `/api/calendar-events/${id}`)).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeHidden();
    } finally {
      const id = await findEventId(baseURL, date, title).then((x) => x ?? findEventId(baseURL, date, edited));
      if (id) await api(baseURL, "DELETE", `/api/calendar-events/${id}`);
    }
  });

  test("week view: creates an event from the week column, then edits and deletes it", async ({ page, baseURL }) => {
    const date = pickDate();
    const title = `Week ${id8()}`;
    const edited = `${title} edited`;
    try {
      await page.goto(`/calendar?view=week&date=${date}`);
      await page.waitForLoadState("networkidle");
      await createFromColumn(page, date, title);
      await expect(page.getByText(title, { exact: true })).toBeVisible();

      const id = await findEventId(baseURL, date, title);
      expect(id, "the created event is stored").toBeTruthy();
      expect((await api(baseURL, "PATCH", `/api/calendar-events/${id}`, { title: edited })).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeVisible();

      expect((await api(baseURL, "DELETE", `/api/calendar-events/${id}`)).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeHidden();
    } finally {
      const id = await findEventId(baseURL, date, title).then((x) => x ?? findEventId(baseURL, date, edited));
      if (id) await api(baseURL, "DELETE", `/api/calendar-events/${id}`);
    }
  });

  test("month view: clicking a date opens its day, where the event is created, then edited and deleted", async ({
    page,
    baseURL,
  }) => {
    const date = pickDate();
    const title = `Month ${id8()}`;
    const edited = `${title} edited`;
    const dayNumber = date.slice(8, 10);
    try {
      await page.goto(`/calendar?view=month&date=${date}`);
      await page.waitForLoadState("networkidle");
      // Cell buttons are named "<two-digit day> <event titles>", so anchor on the number.
      await page.getByRole("button", { name: new RegExp(`^${dayNumber}(\\s|$)`) }).click();
      await expect(page).toHaveURL(new RegExp(`view=day&date=${date}`));

      await createFromColumn(page, date, title);
      await expect(page.getByText(title, { exact: true })).toBeVisible();

      // Back in the month grid, the event shows inside its day cell.
      await page.getByRole("tab", { name: "Month", exact: true }).click();
      await expect(page.getByRole("button", { name: new RegExp(`^${dayNumber}(\\s|$)`) }).filter({ hasText: title })).toBeVisible();

      const id = await findEventId(baseURL, date, title);
      expect(id, "the created event is stored").toBeTruthy();
      expect((await api(baseURL, "PATCH", `/api/calendar-events/${id}`, { title: edited })).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeVisible();

      expect((await api(baseURL, "DELETE", `/api/calendar-events/${id}`)).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeHidden();
    } finally {
      const id = await findEventId(baseURL, date, title).then((x) => x ?? findEventId(baseURL, date, edited));
      if (id) await api(baseURL, "DELETE", `/api/calendar-events/${id}`);
    }
  });

  test("agenda view: lists an event created in the week view, then reflects its edit and delete", async ({
    page,
    baseURL,
  }) => {
    const date = pickDate();
    const title = `Agenda ${id8()}`;
    const edited = `${title} edited`;
    try {
      // The agenda has no add control, so the event is created from the week view.
      await page.goto(`/calendar?view=week&date=${date}`);
      await page.waitForLoadState("networkidle");
      await createFromColumn(page, date, title);

      await page.goto(`/calendar?view=agenda&date=${date}`);
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(title, { exact: true })).toBeVisible();

      const id = await findEventId(baseURL, date, title);
      expect(id, "the created event is stored").toBeTruthy();
      expect((await api(baseURL, "PATCH", `/api/calendar-events/${id}`, { title: edited })).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeVisible();

      expect((await api(baseURL, "DELETE", `/api/calendar-events/${id}`)).status).toBe(200);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(edited, { exact: true })).toBeHidden();
    } finally {
      const id = await findEventId(baseURL, date, title).then((x) => x ?? findEventId(baseURL, date, edited));
      if (id) await api(baseURL, "DELETE", `/api/calendar-events/${id}`);
    }
  });

  test("the view tabs switch views and keep the date, and Next steps the week", async ({ page }) => {
    const date = pickDate();
    await page.goto(`/calendar?view=week&date=${date}`);
    await page.waitForLoadState("networkidle");

    await page.getByRole("tab", { name: "Month", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`view=month&date=${date}`));
    await page.getByRole("tab", { name: "Agenda", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`view=agenda&date=${date}`));
    await page.getByRole("tab", { name: "Week", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`view=week&date=${date}`));

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`view=week&date=${addDaysIso(date, 7)}`));
  });

  test("the add dialog will not create an event without a title", async ({ page }) => {
    const date = pickDate();
    await page.goto(`/calendar?view=day&date=${date}`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: `Add event on ${weekdayOf(date)}`, exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Add event" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Create", exact: true })).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toBeHidden();
  });

  // Known gap, one test per view: the calendar UI only creates events. Clicking an event opens nothing, and no edit or
  // delete control exists in any view. Edit and delete exist only as API routes (PATCH and DELETE /api/calendar-events/[id]).
  for (const view of ["day", "week", "month", "agenda"] as const) {
    test(`${view} view: an event can be edited or deleted from the UI`, async ({ page, baseURL }) => {
      const date = pickDate();
      const title = `NoEdit ${id8()}`;
      const { data } = await api<{ id: string }>(baseURL, "POST", "/api/calendar-events", {
        title,
        startAt: `${date}T18:00:00`,
        endAt: `${date}T19:00:00`,
      });
      try {
        await page.goto(`/calendar?view=${view}&date=${date}`);
        await page.waitForLoadState("networkidle");
        await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
        test.fail(true, `${view} view: no UI edit or delete for calendar events (only the API routes exist)`);
        await page.getByText(title, { exact: true }).first().click();
        await expect(page.getByRole("dialog", { name: /edit event/i })).toBeVisible();
      } finally {
        if (data?.id) await api(baseURL, "DELETE", `/api/calendar-events/${data.id}`);
      }
    });
  }

  test("exports the calendar as an .ics file", async ({ page }) => {
    // Known gap: no calendar export exists. The only text/calendar route is the meal-plan export
    // (/api/meal-plans/[planId]/export), which does not include calendar events.
    await page.goto("/calendar?view=week");
    await page.waitForLoadState("networkidle");
    test.fail(true, "No calendar .ics export: the calendar page has no export control and no route returns text/calendar for events.");
    await expect(page.getByRole("button", { name: /export/i }).or(page.getByRole("link", { name: /\.ics|export/i }))).toBeVisible();
  });
});
