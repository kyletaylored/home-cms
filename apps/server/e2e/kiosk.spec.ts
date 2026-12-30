import { test, expect } from "./fixtures";

/**
 * C9: kiosk mode. /kiosk sets a long-lived kiosk_mode cookie on the browser context of the test. Every test gets a
 * fresh context (Playwright default), so the cookie never reaches e2e/.auth/admin.json; the specs never call
 * storageState() on a context.
 *
 * The admin session comes from the project's storageState, so the full nav (Settings included) is available to
 * compare against.
 */

/** The trimmed kiosk nav, by href (the Home item is labelled "Home" but points at /dashboard). */
const KIOSK_HREFS = ["/dashboard", "/calendar", "/chores", "/rewards", "/polls", "/recipes"];
/** Links that only the full nav shows. */
const FULL_ONLY_HREFS = ["/settings", "/planner", "/shopping", "/lists", "/family"];

/** Every nav link's href in the DOM, de-duplicated. Both the sidebar and the bottom bar render the same links. */
async function navHrefs(page: import("@playwright/test").Page): Promise<string[]> {
  const hrefs = await page.locator("nav a[href]").evaluateAll((links) =>
    links.map((link) => link.getAttribute("href") ?? ""),
  );
  return [...new Set(hrefs)].sort();
}

test.describe("kiosk mode", () => {
  test("/kiosk shows only the trimmed nav and blocks /settings and /users @obscura", async ({ page, context, baseURL }) => {
    const response = await page.goto("/kiosk");
    expect(response?.status(), "/kiosk status").toBeLessThan(400);
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname, "/kiosk redirects to /dashboard").toBe("/dashboard");

    const cookie = (await context.cookies()).find((c) => c.name === "kiosk_mode");
    expect(cookie?.value, "kiosk_mode cookie is set").toBe("1");
    expect(cookie?.httpOnly, "kiosk_mode is httpOnly").toBe(true);
    expect(cookie?.secure, "kiosk_mode is not Secure over http").toBe(false);
    expect(cookie?.expires, "kiosk_mode is long-lived").toBeGreaterThan(Date.now() / 1000 + 60 * 60 * 24 * 300);

    expect(await navHrefs(page), "trimmed nav links").toEqual([...KIOSK_HREFS].sort());
    for (const href of FULL_ONLY_HREFS) {
      await expect(page.locator(`nav a[href="${href}"]`), `${href} is not in kiosk nav`).toHaveCount(0);
    }

    // The proxy blocks these before the page renders, even though the admin session would allow them.
    for (const path of ["/settings", "/users"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(new URL(page.url()).pathname, `${path} is blocked in kiosk mode`).toBe("/dashboard");
    }
  });

  test("kiosk mode leaves the other pages reachable @obscura", async ({ page }) => {
    await page.goto("/kiosk");
    await page.waitForLoadState("networkidle");
    for (const path of ["/calendar", "/chores", "/rewards", "/recipes"]) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} status in kiosk mode`).toBeLessThan(400);
      expect(new URL(page.url()).pathname, `${path} stays reachable`).toBe(path);
    }
  });

  test("kiosk tap targets are at least 56px tall and wide at tablet size", async ({ page }, testInfo) => {
    // Layout-only check: the tablet project is the one with the target viewport (768x1024).
    test.skip(testInfo.project.name !== "chromium-tablet", "tap-target size runs on chromium-tablet only");

    await page.goto("/kiosk");
    await page.waitForLoadState("networkidle");

    const visibleLinks = page.locator("nav a[href]").filter({ visible: true });
    const count = await visibleLinks.count();
    expect(count, "visible kiosk nav links at tablet size").toBeGreaterThanOrEqual(KIOSK_HREFS.length);

    const undersized: string[] = [];
    for (let i = 0; i < count; i++) {
      const link = visibleLinks.nth(i);
      const box = await link.boundingBox();
      const href = (await link.getAttribute("href")) ?? "?";
      if (!box || box.width < 56 || box.height < 56) {
        undersized.push(`${href} ${Math.round(box?.width ?? 0)}x${Math.round(box?.height ?? 0)}`);
      }
    }

    expect(undersized, "kiosk nav links under 56px").toEqual([]);
  });

  test("kiosk mode hides Edit widgets and remove buttons on the dashboard @obscura", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: "Edit widgets", exact: true })).toBeVisible();

    await page.goto("/kiosk");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit widgets", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Remove / })).toHaveCount(0);
  });

  test("/kiosk/exit removes the cookie and restores the full nav @obscura", async ({ page, context }) => {
    // Full nav before entering kiosk mode, so the restore check is a real comparison.
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await expect(page.locator('nav a[href="/settings"]').first()).toHaveCount(1);
    const fullBefore = await navHrefs(page);
    for (const href of FULL_ONLY_HREFS) expect(fullBefore, `${href} in full nav`).toContain(href);

    await page.goto("/kiosk");
    await page.waitForLoadState("networkidle");
    expect(await navHrefs(page), "kiosk nav is trimmed").toEqual([...KIOSK_HREFS].sort());

    const exit = await page.goto("/kiosk/exit");
    expect(exit?.status(), "/kiosk/exit status").toBeLessThan(400);
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname, "/kiosk/exit redirects to /dashboard").toBe("/dashboard");

    const cookie = (await context.cookies()).find((c) => c.name === "kiosk_mode");
    expect(cookie, "kiosk_mode cookie is removed").toBeUndefined();

    expect(await navHrefs(page), "full nav is restored").toEqual(fullBefore);
    await page.goto("/settings");
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname, "/settings reachable after exit").toBe("/settings");
  });
});
