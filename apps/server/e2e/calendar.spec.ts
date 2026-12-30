import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/**
 * Calendar journey (C5): create, edit and delete an event in each view (day, week, month, agenda), and check the
 * ICS export. Google sync is out of scope.
 *
 * What the app offers, and how this spec maps onto it:
 * - Create: the day, week and agenda views have an add control ("Add event on <day>" per column, "Add event" in the
 *   agenda). The month view opens the day view for the clicked date.
 * - Edit and delete: clicking an event in any view opens an "Edit event" dialog with Save and a confirmed Delete.
 *   The journey tests below use the API for the edit/delete step of a created event; the per-view tests at the end
 *   drive the dialog itself.
 * - Export: "Export .ics" in the "…" menu on /calendar downloads /api/calendar-events/export (text/calendar).
 *
 * Shared database: each test uses its own random date in 2041 (days 14-23, so the month grid label is unique) and
 * unique titles. Every event is deleted again in `finally`.
 */

const id8 = () => randomUUID().slice(0, 8);
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const AUTH_STATE = "e2e/.auth/admin.json";

/** The month view's accessible label for a day-number button (matches month-view.tsx). */
function fullDateLabel(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** A date in 2041 whose day-of-month is 14-23 (spread out so tests rarely share a day). */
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

/** Opens the add dialog from the agenda view's add control, fills the title, and creates the event. */
async function createFromAgenda(page: Page, date: string, title: string) {
  await page.getByRole("button", { name: "Add event", exact: true }).click();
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
    try {
      await page.goto(`/calendar?view=month&date=${date}`);
      await page.waitForLoadState("networkidle");
      // The day-number button is labelled with the full date, e.g. "Wednesday, July 15, 2026".
      await page.getByRole("button", { name: fullDateLabel(date), exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`view=day&date=${date}`));

      await createFromColumn(page, date, title);
      await expect(page.getByText(title, { exact: true })).toBeVisible();

      // Back in the month grid, the event shows inside its day cell.
      await page.getByRole("tab", { name: "Month", exact: true }).click();
      await expect(page.getByRole("button", { name: new RegExp(`^${title}`) })).toBeVisible();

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

  test("agenda view: creates an event from the agenda add control, then reflects its edit and delete", async ({
    page,
    baseURL,
  }) => {
    const date = pickDate();
    const title = `Agenda ${id8()}`;
    const edited = `${title} edited`;
    try {
      await page.goto(`/calendar?view=agenda&date=${date}`);
      await page.waitForLoadState("networkidle");
      await createFromAgenda(page, date, title);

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

  // One test per view: clicking an event opens the "Edit event" dialog, where the title and all-day flag are edited
  // and saved, then the event is deleted through the confirm step.
  for (const view of ["day", "week", "month", "agenda"] as const) {
    test(`${view} view: an event can be edited and deleted from the UI`, async ({ page, baseURL, hasTouch }) => {
      const date = pickDate();
      const title = `UiEdit ${id8()}`;
      const edited = `${title} edited`;
      const { data } = await api<{ id: string }>(baseURL, "POST", "/api/calendar-events", {
        title,
        startAt: `${date}T18:00:00`,
        endAt: `${date}T19:00:00`,
      });
      try {
        await page.goto(`/calendar?view=${view}&date=${date}`);
        await page.waitForLoadState("networkidle");
        if (view === "month" && hasTouch) {
          // Month chips are too small for a finger, so a tap on one opens its day, and the event opens from there.
          const box = (await page.getByText(title, { exact: true }).first().boundingBox())!;
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
          await expect(page).toHaveURL(new RegExp(`view=day&date=${date}`));
        }
        await page.getByText(title, { exact: true }).first().click();

        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("heading", { name: "Edit event" })).toBeVisible();
        await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue(title);
        await expect(dialog.getByLabel("Start time", { exact: true })).toHaveValue("18:00");
        await dialog.getByLabel("Title", { exact: true }).fill(edited);
        await dialog.getByLabel("All day", { exact: true }).check();
        await dialog.getByRole("button", { name: "Save", exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(page.getByText(edited, { exact: true }).first()).toBeVisible();
        await expect(page.getByText(title, { exact: true })).toBeHidden();

        const saved = await api<{ title: string; allDay: number }>(baseURL, "GET", `/api/calendar-events/${data?.id}`);
        expect(saved.data?.title).toBe(edited);
        expect(saved.data?.allDay).toBe(1);

        // Delete asks for confirmation first; cancelling leaves the event in place.
        await page.getByText(edited, { exact: true }).first().click();
        await dialog.getByRole("button", { name: "Delete", exact: true }).click();
        const confirmDialog = page.getByRole("alertdialog");
        await expect(confirmDialog).toBeVisible();
        await confirmDialog.getByRole("button", { name: "Cancel", exact: true }).click();
        await expect(confirmDialog).toBeHidden();
        await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(page.getByText(edited, { exact: true }).first()).toBeVisible();

        await page.getByText(edited, { exact: true }).first().click();
        await dialog.getByRole("button", { name: "Delete", exact: true }).click();
        await page.getByRole("alertdialog").getByRole("button", { name: "Delete event", exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(page.getByText(edited, { exact: true })).toBeHidden();
        expect(await findEventId(baseURL, date, edited)).toBeNull();
      } finally {
        if (data?.id) await api(baseURL, "DELETE", `/api/calendar-events/${data.id}`);
      }
    });
  }

  test("exports the calendar as an .ics file", async ({ page, baseURL }) => {
    const date = pickDate();
    const title = `Export ${id8()}`;
    const { data } = await api<{ id: string }>(baseURL, "POST", "/api/calendar-events", {
      title,
      startAt: `${date}T18:00:00`,
      endAt: `${date}T19:00:00`,
    });
    try {
      await page.goto(`/calendar?view=week&date=${date}`);
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "More calendar actions" }).click();
      const link = page.getByRole("menuitem", { name: "Export .ics", exact: true });
      await expect(link).toBeVisible();
      const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
      expect(download.suggestedFilename()).toMatch(/\.ics$/);
      const path = await download.path();
      const text = readFileSync(path, "utf8");
      expect(text).toContain("BEGIN:VCALENDAR");
      expect(text).toContain("BEGIN:VEVENT");
      expect(text).toContain(`SUMMARY:${title}`);
      expect(text).toContain(`DTSTART:${date.replace(/-/g, "")}T180000`);

      // The route itself serves text/calendar to an authenticated caller and rejects an anonymous one.
      const res = await fetch(new URL(`/api/calendar-events/export?start=${date}&end=${date}`, baseURL), {
        headers: { cookie: adminCookie() },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/calendar");
      expect((await fetch(new URL("/api/calendar-events/export", baseURL))).status).toBe(401);
    } finally {
      if (data?.id) await api(baseURL, "DELETE", `/api/calendar-events/${data.id}`);
    }
  });
});
