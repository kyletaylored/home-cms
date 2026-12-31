import { STYLEGUIDE_GROUPS, expect, test } from "./fixtures";

const entry = (id: string) => `#component-${id}`;

test("search finds a component by name and by what it does", async ({ page }) => {
  await page.goto("design/");
  const nav = page.getByRole("navigation", { name: "Design system sections" });
  const search = nav.getByRole("searchbox");
  // The page is server-rendered, so typing can come before React listens.
  await expect(async () => {
    await search.fill("card");
    await expect(nav.getByRole("status")).toContainText("found", { timeout: 500 });
  }).toPass();
  await expect(nav.getByRole("link").first()).toContainText("Card");

  await search.fill("undo");
  await nav.getByRole("link", { name: /^toast, useToast/ }).click();
  await expect(page.locator(entry("toast"))).toHaveAttribute("open", "");
  await expect(page.locator(`${entry("toast")} summary`)).toBeInViewport();

  await search.fill("zzz");
  await expect(nav.getByRole("status")).toContainText("Nothing found");
  await search.press("Escape");
  await expect(nav.getByRole("link", { name: "01 Colour" })).toBeVisible();
});

test("a link to a component opens it, and the code can be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("design/#component-button");
  const button = page.locator(entry("button"));
  await expect(button).toHaveAttribute("open", "");
  // Read from the component, not written by hand.
  await expect(button.getByText('"default" | "destructive" | "outline" | "secondary" | "ghost" | "link"')).toBeVisible();
  await button.getByRole("button", { name: "Copy code for Button" }).click();
  await expect(button.getByText("Copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('import { Button } from "@/components/ui/button";');
  expect(copied).toContain("Add dinner");

  await button.getByRole("link", { name: "ConfirmDelete" }).click();
  await expect(page.locator(entry("confirm-delete"))).toHaveAttribute("open", "");

  // The same link again, after closing the entry by hand.
  await page.locator(`${entry("confirm-delete")} summary`).click();
  await expect(page.locator(entry("confirm-delete"))).not.toHaveAttribute("open", "");
  await button.getByRole("link", { name: "ConfirmDelete" }).click();
  await expect(page.locator(entry("confirm-delete"))).toHaveAttribute("open", "");
});

test("a section opens at a real phone width, light and dark side by side", async ({ page }) => {
  await page.goto("design/");
  const section = page.locator("#calendar-and-planner");
  await expect(async () => {
    await section.getByRole("button", { name: /^Preview sizes/ }).click();
    await expect(section.locator("iframe")).toHaveCount(2, { timeout: 500 });
  }).toPass();
  const light = page.frameLocator('iframe[title="Calendar and planner, light, 375px wide"]');
  const dark = page.frameLocator('iframe[title="Calendar and planner, dark, 375px wide"]');
  await expect(light.getByRole("heading", { name: "Calendar and planner" })).toBeVisible();
  expect(await light.locator("html").evaluate((el) => el.clientWidth)).toBeLessThanOrEqual(375);
  await expect(dark.locator("html")).toHaveClass(/dark/);
  await expect(light.locator("html")).not.toHaveClass(/dark/);

  await section.getByRole("tab", { name: "Desktop" }).click();
  await section.getByRole("tab", { name: "Dark" }).click();
  await expect(section.locator("iframe")).toHaveCount(1);
  await expect(section.locator("iframe")).toHaveAttribute("title", "Calendar and planner, dark, 1280px wide");
});

test("the token inspector names the tokens of what is selected, without working it", async ({ page }) => {
  await page.goto("design/");
  const inspector = page.getByRole("region", { name: "Token inspector" });
  await expect(async () => {
    await page.getByRole("button", { name: "Inspect tokens" }).click();
    await expect(inspector).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.locator("#buttons").getByRole("button", { name: "Save", exact: true }).first().click({ force: true });
  await expect(inspector).toContainText("primaryForeground");
  await expect(inspector).toContainText("control");
  await expect(inspector).toContainText(":1");

  await page.locator("#confirmation-flows").getByRole("button", { name: /Delete/ }).first().click({ force: true });
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await inspector.getByRole("button", { name: "Close the token inspector" }).click();
  await expect(inspector).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Inspect tokens" })).toBeFocused();
  await page.locator("#confirmation-flows").getByRole("button", { name: /Delete/ }).first().click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
});

test("the token inspector sees a solid colour with no blue, follows the theme, and closes with Esc", async ({ page }) => {
  await page.goto("design/");
  const inspector = page.getByRole("region", { name: "Token inspector" });
  await expect(async () => {
    await page.getByRole("button", { name: "Inspect tokens" }).click();
    await expect(inspector).toBeVisible({ timeout: 500 });
  }).toPass();
  const card = page.locator("#cards").getByText("5 dinners planned, 2 still open.");
  await card.evaluate((el) => (el.style.backgroundColor = "rgb(107, 64, 0)"));
  await card.click({ force: true });
  await expect(inspector).toContainText("rgb(107, 64, 0)");

  const text = page.locator("#cards-title");
  await text.click({ force: true });
  const light = await inspector.innerText();
  await page.getByRole("tablist", { name: "Preview theme" }).first().getByRole("tab", { name: "Dark" }).click();
  await expect.poll(() => inspector.innerText()).not.toBe(light);
  await expect(inspector).toContainText("foreground");

  await page.keyboard.press("Escape");
  await expect(inspector).toHaveCount(0);
});

test("an odd address doesn't break the page", async ({ page }) => {
  await page.goto("design/#100%");
  await expect(page.getByRole("heading", { name: "Design system", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Inspect tokens" }).click();
  await expect(page.locator("#colour")).toBeVisible();
});

test("the page fits a phone, with every component open", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("design/");
  await page.locator("details").evaluateAll((all) => all.forEach((el) => ((el as HTMLDetailsElement).open = true)));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("every section shows by itself", async ({ page }) => {
  for (const { id, title } of STYLEGUIDE_GROUPS.flatMap((group) => [...group.items])) {
    await page.goto(`design/preview/?section=${id}&theme=light`);
    await expect(page.locator(`#${id}-title`), id).toContainText(title);
  }
  await page.goto("design/preview/?section=constructor");
  await expect(page.getByText("There is no such section")).toBeVisible();
});
