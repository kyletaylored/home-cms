import { STARTER_PACKS } from "@home-cms/shared";
import { test, expect } from "./fixtures";

/** Starter packs, the way back from pages below a main section, and pages filling the screen. */

test("adds a chore pack in one go, without duplicates", async ({ page }) => {
  // Other specs share this database and run at the same time, so clean up only this pack's chores.
  const outdoor = STARTER_PACKS.find((pack) => pack.id === "outdoor")!.items.map((item) => item.name);
  try {
    await page.goto("/chores/manage");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Add a pack" }).click();
    const dialog = page.getByRole("dialog", { name: "Add a pack" });
    await dialog.getByRole("checkbox", { name: /^Outdoor/ }).check();
    await dialog.getByRole("button", { name: /items in Outdoor/ }).click();
    await dialog.getByRole("checkbox", { name: "Mow the lawn" }).uncheck();
    await dialog.getByRole("button", { name: /^Add \d+ chores?$/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Rake leaves", { exact: true })).toBeVisible();
    await expect(page.getByText("Mow the lawn", { exact: true })).toHaveCount(0);

    // Adding the same pack again only fills in what's missing.
    const again = await page.request.post("/api/starter-packs", { data: { packs: [{ id: "outdoor" }] } });
    expect((await again.json()).data.chores).toBe(1);
  } finally {
    const chores = (await (await page.request.get("/api/chores")).json()).data as { id: string; name: string }[];
    for (const chore of chores) if (outdoor.includes(chore.name)) await page.request.delete(`/api/chores/${chore.id}`);
  }
});

test("back from a recipe returns to where you were", async ({ page }) => {
  await page.goto("/recipes?kid_friendly=1");
  await page.waitForLoadState("networkidle");
  await page.locator('main a[href^="/recipes/"]:not([href$="/new"]):not([href$="/generate"])').first().click();
  await expect(page).toHaveURL(/\/recipes\/[^/?]+$/);
  const recipeUrl = page.url();

  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await crumbs.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/recipes\?kid_friendly=1$/);

  // Opened directly, as from a bookmark: there is nothing to go back to, so it opens the recipe list.
  const fresh = await page.context().newPage();
  await fresh.goto(recipeUrl);
  await fresh.waitForLoadState("networkidle");
  await fresh.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Back" }).click();
  await expect(fresh).toHaveURL(/\/recipes$/);
  await fresh.close();
});

for (const [path, parent] of [
  ["/recipes/new", "Recipes"],
  ["/recipes/generate", "Recipes"],
  ["/chores/manage", "Chores"],
  ["/rewards/manage", "Rewards"],
  ["/users", "Settings"],
  ["/profile", "Home"],
] as const) {
  test(`${path} links back to ${parent}`, async ({ page }) => {
    await page.goto(path);
    await expect(
      page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: parent, exact: true }),
    ).toBeVisible();
  });
}

test("pages fill a large screen without scrolling sideways", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-desktop", "sets its own sizes");
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const path of ["/dashboard", "/chores", "/planner", "/calendar", "/lists", "/family", "/recipes"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { body, main, scroll } = await page.evaluate(() => {
      const el = document.querySelector("main")!;
      return {
        body: el.firstElementChild!.getBoundingClientRect().width,
        main: el.getBoundingClientRect().width,
        scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(body / main, `${path} uses the width`).toBeGreaterThan(0.9);
    expect(scroll, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});
