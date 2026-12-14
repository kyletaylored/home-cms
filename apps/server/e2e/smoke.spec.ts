import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { DEMO_USERNAME, DEMO_PASSWORD } from "../src/lib/db/demo-credentials";

/** Signed-in routes from docs/qa/browser-checklist.md (dynamic /recipes/[id] is covered separately). */
const ROUTES = [
  "/dashboard",
  "/planner",
  "/recipes",
  "/recipes/new",
  "/recipes/generate",
  "/shopping",
  "/chores",
  "/chores/manage",
  "/rewards",
  "/rewards/manage",
  "/calendar",
  "/lists",
  "/family",
  "/profile",
  "/settings",
  "/users",
] as const;

/** Known, accepted browser noise on every route. Each entry needs a comment naming the issue. Currently empty. */
const ALLOWLIST: RegExp[] = [];

/**
 * Known noise on one route only, for bugs that show up intermittently (so `test.fail` would flake). Each entry
 * needs a comment naming the bug; remove it when the bug is fixed.
 */
const ROUTE_ALLOWLIST: Record<string, RegExp[]> = {
  // Currently empty. /rewards used to have an entry for the nested-button hydration error (member-balance card
  // <button> wrapping the "Record payout" <Button>; Phase A browser pass, finding 1). React only logs that in its
  // dev build and the e2e server is now a production build, so it no longer fails. The bug is still real.
};

const EMPTY_STORAGE = { cookies: [], origins: [] };

function originOf(baseURL: string | undefined): string {
  if (!baseURL) throw new Error("baseURL is not set");
  return new URL(baseURL).origin;
}

/**
 * Collects browser-side problems for one page: console errors, failed requests, and responses
 * with status >= 400 from the app's own origin. Attach before navigating.
 */
function collectProblems(page: Page, origin: string, path: string): string[] {
  const problems: string[] = [];
  const patterns = [...ALLOWLIST, ...(ROUTE_ALLOWLIST[path] ?? [])];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (!patterns.some((pattern) => pattern.test(text))) problems.push(`console error: ${text}`);
  });
  page.on("requestfailed", (req) => {
    // Next cancels in-flight RSC prefetches and navigations; an aborted request isn't a failure.
    if (req.failure()?.errorText.includes("ERR_ABORTED")) return;
    problems.push(`request failed: ${req.method()} ${req.url()} (${req.failure()?.errorText ?? "unknown"})`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && new URL(res.url()).origin === origin) {
      problems.push(`HTTP ${res.status()} ${res.request().method()} ${res.url()}`);
    }
  });
  return problems;
}

/**
 * Loads a page and checks it. `knownBug` marks the browser-problems check (and only that) as an expected
 * failure, so a 500, a redirect or a missing heading still fails the test.
 */
async function expectHealthyPage(page: Page, origin: string, path: string, knownBug?: string) {
  const problems = collectProblems(page, origin, path);
  const response = await page.goto(path);
  expect(response?.status(), `HTTP status for ${path}`).toBeLessThan(400);
  expect(new URL(page.url()).pathname, `final URL for ${path}`).toBe(path);
  await expect(page.getByRole("heading").first(), `heading on ${path}`).toBeVisible();
  // The heading is server-rendered, so it shows before React hydrates. Wait for the client bundle and its
  // data fetches to settle, so hydration errors and failed client requests are caught too.
  await page.waitForLoadState("networkidle");
  test.fail(knownBug !== undefined, knownBug);
  expect(problems, `browser problems on ${path}`).toEqual([]);
}

/**
 * Known app bugs that only show once React hydrates, so they fail on the Chromium projects but not on
 * Obscura (which doesn't hydrate). Each is a `test.fail` there, so the suite stays green while the bug is
 * open. Remove the entry when fixed. Currently empty.
 *
 * The e2e server is a production build, where React no longer logs its dev-only nesting warnings, so the
 * entries that used to live here pass: /shopping's nested <button> (InfoTooltip inside a section header
 * <button>) is still in the code, it is just not visible in prod. docs/qa/passes/2026-12-13-phase-a.md.
 */
const HYDRATION_BUGS: Partial<Record<(typeof ROUTES)[number], string>> = {};

test.describe("signed-in routes", () => {
  for (const route of ROUTES) {
    test(`${route} renders with no browser problems @obscura`, async ({ page, baseURL }, testInfo) => {
      const bug = testInfo.project.name.startsWith("chromium") ? HYDRATION_BUGS[route] : undefined;
      await expectHealthyPage(page, originOf(baseURL), route, bug);
    });
  }

  test("recipe detail renders from the first recipe link @obscura", async ({ page, baseURL }) => {
    await page.goto("/recipes");
    const href = await page.locator('a[href^="/recipes/"]').evaluateAll((links) =>
      links
        .map((link) => link.getAttribute("href"))
        .find((h) => h !== null && /^\/recipes\/[^/]+$/.test(h) && h !== "/recipes/new" && h !== "/recipes/generate"),
    );
    expect(href, "a recipe link on /recipes").toBeTruthy();
    await expectHealthyPage(page, originOf(baseURL), href as string);
  });
});

test.describe("signed out", () => {
  test.use({ storageState: EMPTY_STORAGE });

  test("login renders the sign-in form @obscura", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Username or email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  });

  test("dashboard redirects to login @obscura", async ({ page }) => {
    await page.goto("/dashboard");
    expect(new URL(page.url()).pathname).toBe("/login");
  });
});

test.describe("login and logout journey", () => {
  test.use({ storageState: EMPTY_STORAGE });

  test("signs in, signs out through the UI, and gates the dashboard again", async ({ page }, testInfo) => {
    await page.goto("/login");
    // Typing before React hydrates the form loses the input (or submits the plain HTML form), which shows up
    // when the dev server is busy. Wait for the page to settle first.
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Username or email").fill(DEMO_USERNAME);
    await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // B1: the server runs a production build over plain http://. Session cookies must not be Secure there, or the
    // browser drops them and login silently fails (the URL assertion above would already have caught that).
    const cookies = await page.context().cookies();
    for (const name of ["accessToken", "refreshToken"]) {
      expect(cookies.find((c) => c.name === name)?.secure, `${name} secure flag over http`).toBe(false);
    }

    // The "Log out" button lives in the desktop/tablet header (md:flex). At phone width the header is hidden
    // and the bottom bar has no sign-out entry, so there is no way to log out at 375px. Known app bug.
    test.fail(
      testInfo.project.name === "chromium-phone",
      "No logout control at phone width: the header Log out button is md:flex only and the bottom bar has no sign-out.",
    );
    const logout = page.getByRole("button", { name: "Log out", exact: true });
    await expect(logout).toBeVisible();
    await logout.click();
    await expect(page).toHaveURL(/\/login$/);
    // Logout's own redirect and refresh can still be in flight once the URL changes; navigating now would
    // abort with ERR_ABORTED. Let it settle first.
    await page.waitForLoadState("networkidle");

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });
});

/**
 * Known app bugs: routes whose content is wider than a 375px phone viewport. Each is a `test.fail` on
 * chromium-phone only, so the suite stays green while the bug is open. Remove the entry when fixed.
 */
const PHONE_OVERFLOW_BUGS: Partial<Record<(typeof ROUTES)[number], string>> = {
  // /planner overflows at 375px (scrollWidth 409). Seven-column meal grid is not stacked on phone.
  "/planner": "Planner grid is wider than a 375px phone viewport (scrollWidth 409).",
  // /users overflows at 375px (scrollWidth 514). User list table is not responsive.
  "/users": "User list is wider than a 375px phone viewport (scrollWidth 514).",
};

test.describe("layout", () => {
  for (const route of ROUTES) {
    test(`${route} has no horizontal scroll`, async ({ page }, testInfo) => {
      const bug = PHONE_OVERFLOW_BUGS[route];
      await page.goto(route);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      test.fail(testInfo.project.name === "chromium-phone" && bug !== undefined, bug);
      expect(scrollWidth, `scrollWidth on ${route} at ${innerWidth}px wide`).toBeLessThanOrEqual(innerWidth);
    });
  }
});
