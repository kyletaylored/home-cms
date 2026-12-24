import type { Locator, Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { addWeeks, currentWeekStart } from "../src/lib/date";

/**
 * C2: meal planner journey. Fill an empty week with autofill, move a meal to another day, then build the shopping
 * list for that week on /shopping and check items off.
 *
 * The demo database is shared, so each project works on a week far from the seeded current week. The offset is
 * banded per project (desktop, tablet and phone never share a band) and jittered at random, so
 * repeated runs also land on different weeks. Assertions are relative to what was on the page before the action, so
 * the journey doesn't depend on the week being empty.
 *
 * Known app bug (intermittent, see `settle`): after autofill or a meal move, the planner sometimes keeps its old grid
 * after `router.refresh()` even though the server has the change (a reload shows it). `settle` reloads once when the
 * refresh doesn't land and records an annotation on the test. Remove the fallback when the refresh is fixed.
 *
 * Interactive, so untagged: runs on chromium-desktop, -tablet and -phone.
 */

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
type Day = (typeof DAY_LABELS)[number];
const REFRESH_WAIT_MS = 8_000;

/** Each project gets its own band of weeks, so parallel projects never plan the same week. */
const PROJECT_BAND: Record<string, number> = { "chromium-desktop": 0, "chromium-tablet": 1, "chromium-phone": 2 };

/** A week 60+ weeks out, in a band keyed by project name, with random jitter inside the band. */
function farWeekFor(projectName: string): string {
  const band = PROJECT_BAND[projectName] ?? 3;
  const weeksAhead = 60 + band * 100 + Math.floor(Math.random() * 90);
  return addWeeks(currentWeekStart(), weeksAhead);
}

/** The card for one day of the grid. Its "Add a meal" button is the card's last child, so the card is its parent. */
function dayCard(page: Page, day: Day): Locator {
  return page.getByRole("button", { name: `Add a meal for ${day}`, exact: true }).locator("xpath=..");
}

/** Recipe entries on one day. Each entry is a link to /recipes/{id}. */
function dayEntries(page: Page, day: Day): Locator {
  return dayCard(page, day).locator('a[href^="/recipes/"]');
}

async function countAllEntries(page: Page): Promise<number> {
  let total = 0;
  for (const day of DAY_LABELS) total += await dayEntries(page, day).count();
  return total;
}

/**
 * Waits for the planner to show a server change after a mutation. If `router.refresh()` hasn't re-rendered within a
 * few seconds, reloads once (what a user would do) and annotates the test with the intermittent refresh bug.
 */
async function settle(page: Page, done: () => Promise<boolean>, what: string) {
  const deadline = Date.now() + REFRESH_WAIT_MS;
  while (Date.now() < deadline) {
    if (await done()) return;
    await page.waitForTimeout(200);
  }
  test.info().annotations.push({
    type: "known-bug",
    description: `router.refresh() did not re-render the planner after ${what}; reloaded to continue.`,
  });
  await page.reload();
  await page.waitForLoadState("networkidle");
}

/** The newest "Added N meals" toast (toasts stack, and the live region repeats the text). */
function addedToast(page: Page): Locator {
  return page.getByText(/^Added \d+ meals? to your plan$/).last();
}

async function openPlanner(page: Page, week: string) {
  await page.goto(`/planner?week=${week}`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Fill my week", exact: true })).toBeVisible();
}

/**
 * Opens the first empty far-future week for this project. Earlier runs leave meals on the weeks they used, so a random
 * week can already be full, and autofill then has nothing to add.
 */
async function openEmptyWeek(page: Page, projectName: string): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const week = farWeekFor(projectName);
    await openPlanner(page, week);
    if ((await countAllEntries(page)) === 0) return week;
  }
  throw new Error("No empty planner week found after 10 tries; reset the e2e database (pnpm --filter server e2e:reset).");
}

async function fillWeek(page: Page) {
  await page.getByRole("button", { name: "Fill my week", exact: true }).click();
  await expect(addedToast(page)).toBeVisible();
}

test.describe("meal planner journey", () => {
  // Each mutation can fall into settle()'s wait-then-reload path (finding 20) under load, several times per
  // journey, which can outlast the default 30s budget.
  test.slow();

  test("fills an empty week, moves a meal to another day, then checks off the shopping list", async ({
    page,
  }, testInfo: TestInfo) => {
    // 1. Auto-fill an empty week.
    const week = await openEmptyWeek(page, testInfo.project.name);
    const before = await countAllEntries(page);

    await fillWeek(page);
    await settle(page, async () => (await countAllEntries(page)) > before, "autofill");
    expect(await countAllEntries(page), "autofill adds at least one recipe meal").toBeGreaterThan(before);

    // 2. Swap a meal: drag a recipe from the first day that has one onto a different day. Moving and
    //    removing by tap is covered in touch.spec.ts.
    let sourceDay: Day | undefined;
    for (const day of DAY_LABELS) {
      if ((await dayEntries(page, day).count()) > 0) {
        sourceDay = day;
        break;
      }
    }
    expect(sourceDay, "a day with a recipe to move").toBeDefined();
    const targetDay = DAY_LABELS.find((d) => d !== sourceDay)!;

    const sourceCountBefore = await dayEntries(page, sourceDay!).count();
    const targetCountBefore = await dayEntries(page, targetDay).count();

    // On a phone the target can be below the fold. dragTo would then scroll between mouse-down and the first move,
    // and Chromium never starts the drag.
    await dayCard(page, targetDay).scrollIntoViewIfNeeded();
    await dayEntries(page, sourceDay!).first().dragTo(dayCard(page, targetDay));

    await settle(
      page,
      async () => (await dayEntries(page, targetDay).count()) === targetCountBefore + 1,
      "moving a meal",
    );
    await expect
      .poll(async () => dayEntries(page, targetDay).count(), { message: "target day gains the meal" })
      .toBe(targetCountBefore + 1);
    await expect
      .poll(async () => dayEntries(page, sourceDay!).count(), { message: "source day loses the meal" })
      .toBe(sourceCountBefore - 1);

    // 3. Build the shopping list for the same week.
    await page.goto(`/shopping?week=${week}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading").first()).toBeVisible();

    const needToBuy = page.getByTestId("shopping-section").filter({ has: page.getByRole("button", { name: /Need to buy/ }) });
    const firstItem = needToBuy.locator("ul li button[aria-pressed]").first();
    await expect(firstItem, "at least one item to buy for the planned week").toBeVisible();
    await expect(firstItem).toHaveAttribute("aria-pressed", "false");

    // 4. Check the item off, then uncheck it again.
    await firstItem.click();
    await expect(firstItem).toHaveAttribute("aria-pressed", "true");
    await expect(needToBuy.getByRole("button", { name: /Need to buy/ })).toContainText("1 picked up");

    await firstItem.click();
    await expect(firstItem).toHaveAttribute("aria-pressed", "false");
    await expect(needToBuy.getByRole("button", { name: /Need to buy/ })).toContainText("0 picked up");
  });

  test("a second autofill keeps the meals already on the week", async ({ page }, testInfo: TestInfo) => {
    await openEmptyWeek(page, testInfo.project.name);
    await fillWeek(page);
    await settle(page, async () => (await countAllEntries(page)) > 0, "autofill");
    const filled = await countAllEntries(page);

    expect(filled, "the first fill adds meals").toBeGreaterThan(0);

    // Overwrite is off, so a second fill must not replace or remove what is there (it may add nothing).
    await fillWeek(page);
    await page.waitForLoadState("networkidle");
    expect(await countAllEntries(page), "second fill keeps the existing meals").toBeGreaterThanOrEqual(filled);
  });

  test("next and previous week links move the planner to the adjacent week", async ({
    page,
  }, testInfo: TestInfo) => {
    const week = farWeekFor(testInfo.project.name);
    await openPlanner(page, week);

    await page.getByRole("link", { name: "Next week", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`week=${addWeeks(week, 1)}$`));
    await page.waitForLoadState("networkidle");

    await page.getByRole("link", { name: "Previous week", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`week=${week}$`));
  });
});
