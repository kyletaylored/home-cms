import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const SHOTS = process.env.EDITOR_SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const widget = (page: Page, name: string) => page.getByRole("group", { name: new RegExp(`^${name}, \\d wide`) });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const left = async (page: Page, name: string) => (await widget(page, name).boundingBox())!.x;

const chooseList = (page: Page) => page.getByText(/Choose a list to show here|No lists yet/);

async function open(page: Page) {
  await page.goto("/dashboard");
  await page.waitForLoadState("networkidle");
  await button(page, "Edit widgets").click();
}

// The dashboard belongs to the shared demo admin, so put it back afterwards.
test.describe("arranging widgets", () => {
  let before: Array<{ widgetDefinitionId: string; gridX: number | null; gridY: number | null; widthCols: number | null; heightRows: number | null }>;
  test.beforeEach(async ({ page }) => {
    before = (await (await page.request.get("/api/dashboard/layout")).json()).data.widgets;
    const standard = [
      { widgetDefinitionId: "calendar_summary", x: 0, y: 0, w: 2, h: 2 },
      { widgetDefinitionId: "upcoming_chores", x: 2, y: 0, w: 1, h: 1 },
      { widgetDefinitionId: "clock", x: 3, y: 0, w: 1, h: 1 },
      { widgetDefinitionId: "weather", x: 2, y: 1, w: 1, h: 1 },
    ];
    expect((await page.request.put("/api/dashboard/layout", { data: { widgets: standard } })).status()).toBe(200);
  });
  test.afterEach(async ({ page }) => {
    const placed = before.every((w) => w.gridX !== null);
    if (!placed) return; // never arranged before: the standard places above are what it showed
    await page.request.put("/api/dashboard/layout", {
      data: {
        widgets: before.map((w) => ({ widgetDefinitionId: w.widgetDefinitionId, x: w.gridX, y: w.gridY, w: w.widthCols, h: w.heightRows })),
      },
    });
  });

  test("add, resize, undo, cancel and save", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page);
    await button(page, "Add widget").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(600);
    await shot(page, "gallery-1280");
    await button(page, "Add List").click();
    await expect(widget(page, "List")).toBeFocused();
    await button(page, "2 × 2").click();
    await expect(widget(page, "List")).toHaveAccessibleName("List, 2 wide and 2 high");
    await page.waitForTimeout(400);
    await shot(page, "editor-1280");

    await button(page, "Undo").click();
    await expect(widget(page, "List")).toHaveAccessibleName("List, 1 wide and 2 high");
    await page.keyboard.press("Control+z");
    await expect(widget(page, "List")).toHaveCount(0);
    await button(page, "Redo").click();
    await expect(widget(page, "List")).toBeVisible();

    await button(page, "Cancel").click();
    await expect(button(page, "Edit widgets")).toBeFocused();
    await expect(page.getByText("Clock", { exact: true }), "Home shows its widgets again").toBeVisible();
    await expect(chooseList(page)).toHaveCount(0);

    await button(page, "Edit widgets").click();
    await button(page, "Add widget").click();
    await button(page, "Add List").click();
    await button(page, "Done").click();
    await expect(button(page, "Edit widgets")).toBeFocused();
    await expect(chooseList(page), "without a reload").toBeVisible();
    await page.reload();
    await expect(chooseList(page)).toBeVisible();
  });

  test("move with the keyboard and by dragging", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page);
    const start = await left(page, "Clock");
    await widget(page, "Clock").focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => left(page, "Clock")).toBeLessThan(start - 100);
    await expect(widget(page, "Clock")).toBeFocused();
    await page.keyboard.press("Shift+ArrowDown");
    await expect(widget(page, "Clock")).toHaveAccessibleName("Clock, 1 wide and 2 high");
    await expect(widget(page, "Clock")).toBeFocused();
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+z");
    await expect.poll(() => left(page, "Clock")).toBeCloseTo(start, 0);

    const box = (await widget(page, "Clock").boundingBox())!;
    await page.mouse.move(box.x + 60, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x - 400, box.y + 60, { steps: 12 });
    await page.mouse.up();
    await expect.poll(() => left(page, "Clock")).toBeLessThan(start - 100);
    await expect(button(page, "Undo")).toBeEnabled();
    await button(page, "Undo").click();
    await expect.poll(() => left(page, "Clock")).toBeCloseTo(start, 0);
    await expect(button(page, "Undo")).toBeDisabled();

    await page.keyboard.press("Tab");
    await widget(page, "Weather").focus();
    await page.keyboard.press("Delete");
    await expect(widget(page, "Weather")).toHaveCount(0);
  });

  test("move with the buttons, and turn the screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page);
    await page.setViewportSize({ width: 1024, height: 768 });
    const start = await left(page, "Clock");
    await widget(page, "Clock").click();
    await button(page, "Move Clock left").click();
    await expect.poll(() => left(page, "Clock")).toBeLessThan(start - 100);
    await button(page, "Move Clock right").click();
    await expect.poll(() => left(page, "Clock")).toBeCloseTo(start, 0);
    // At the edge nothing happens, and the focus stays free to move on.
    await widget(page, "Clock").focus();
    await page.keyboard.press("ArrowRight");
    await widget(page, "Weather").focus();
    await expect(widget(page, "Weather")).toBeFocused();
  });

  test("start from a layout, on a tablet", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await open(page);
    await button(page, "Start from").click();
    await page.getByRole("menuitem", { name: "Family board" }).click();
    await expect(widget(page, "Today by Person")).toBeVisible();
    await widget(page, "Clock").click();
    await page.waitForTimeout(400);
    await shot(page, "editor-768");
    for (const name of ["Planning", "Chores and rewards"]) {
      await button(page, "Start from").click();
      await page.getByRole("menuitem", { name }).click();
      await page.waitForTimeout(400);
      await shot(page, `start-${name}`);
    }
  });

  test("on a phone, change the order without touching the grid", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page);
    await button(page, "Move Clock up").click();
    await button(page, "Move Clock up").click();
    await expect(page.getByRole("listitem").filter({ hasText: "Clock" })).toBeVisible();
    await shot(page, "editor-375");
    await button(page, "Done").click();
    await expect(button(page, "Edit widgets")).toBeVisible();
    const { widgets } = (await (await page.request.get("/api/dashboard/layout")).json()).data;
    expect(widgets.map((w: { widgetDefinitionId: string }) => w.widgetDefinitionId)).toEqual([
      "clock",
      "calendar_summary",
      "upcoming_chores",
      "weather",
    ]);
    expect(widgets[0]).toMatchObject({ gridX: 3, gridY: 0 });
  });

  test("a failed save keeps the changes", async ({ page }) => {
    await page.route("**/api/dashboard/layout", (route) => (route.request().method() === "PUT" ? route.abort() : route.continue()));
    await open(page);
    await button(page, "Remove Clock").first().click();
    await button(page, "Done").click();
    await expect(page.getByText("Couldn't save your dashboard", { exact: true })).toBeVisible();
    await expect(button(page, "Undo")).toBeEnabled();
  });
});
