import { randomUUID } from "node:crypto";
import type { BrowserContext, Page } from "@playwright/test";
import { TOUCH_TARGET } from "@home-cms/shared";
import { DEMO_USERNAME, DEMO_PASSWORD } from "../src/lib/db/demo-credentials";
import { addWeeks, currentWeekStart } from "../src/lib/date";
import { test, expect } from "./fixtures";
import { findTouchProblems, formatTouchProblems, TOUCH_SCREENS } from "./touch-targets";

/**
 * The app on a touchscreen tablet (issue #88). Runs only on the two tablet projects, which emulate touch:
 * chromium-tablet (portrait) and chromium-tablet-landscape.
 *
 * The size check walks every screen in one test per mode instead of one test per screen: a new browser context,
 * screenshot and trace per screen would cost CI far more than the measuring does.
 */

const EMPTY_STORAGE = { cookies: [], origins: [] };

async function settled(page: Page) {
  await page.waitForLoadState("networkidle");
}

/** Signs this context in with a session of its own, so a test may expire or use it up without breaking the others. */
async function signIn(context: BrowserContext, baseURL: string | undefined) {
  const res = await fetch(`${baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: DEMO_USERNAME, password: DEMO_PASSWORD }),
  });
  const { data } = (await res.json()) as { data: { accessToken: string; refreshToken: string } };
  await context.addCookies([
    { name: "accessToken", value: data.accessToken, url: baseURL, httpOnly: true },
    { name: "refreshToken", value: data.refreshToken, url: baseURL, httpOnly: true },
  ]);
}

test.describe("touch target size", () => {
  for (const mode of ["normal", "kiosk"] as const) {
    const min = mode === "kiosk" ? TOUCH_TARGET.kiosk : TOUCH_TARGET.default;

    test(`every control is at least ${min}px in ${mode} mode`, async ({ page }) => {
      test.setTimeout(240_000);
      if (mode === "kiosk") await page.goto("/kiosk");
      for (const screen of TOUCH_SCREENS) {
        if (screen.signedOut || (mode === "kiosk" && screen.kiosk === false)) continue;
        await test.step(screen.name, async () => {
          await page.goto(screen.path);
          await settled(page);
          if (screen.open) {
            await screen.open(page);
            await settled(page);
          }
          expect.soft(formatTouchProblems(await findTouchProblems(page, min, screen.layer)), `small targets on "${screen.name}"`).toEqual([]);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect.soft(overflow, `sideways scroll on "${screen.name}"`).toBeLessThanOrEqual(0);
        });
      }
    });
  }

  // Kiosk mode makes the buttons 56px, so a narrow card can't fit them beside the name.
  test("a family member's name and buttons stay inside their card in kiosk mode", async ({ page }) => {
    await page.goto("/kiosk");
    await page.goto("/family");
    await settled(page);
    const edits = page.getByRole("button", { name: /^Edit / });
    await expect(edits.first()).toBeVisible();
    const spills = await edits.evaluateAll((buttons) =>
      buttons.flatMap((button) => {
        const header = button.parentElement?.parentElement;
        return header && header.scrollWidth > header.clientWidth
          ? [`${button.textContent}: ${header.scrollWidth - header.clientWidth}px too wide`]
          : [];
      }),
    );
    expect(spills).toEqual([]);
  });

  test.describe("signed out", () => {
    test.use({ storageState: EMPTY_STORAGE });

    test(`every control is at least ${TOUCH_TARGET.default}px on the sign-in screens`, async ({ page }) => {
      for (const screen of TOUCH_SCREENS.filter((s) => s.signedOut)) {
        await page.goto(screen.path);
        await settled(page);
        expect
          .soft(formatTouchProblems(await findTouchProblems(page, TOUCH_TARGET.default)), `small targets on "${screen.name}"`)
          .toEqual([]);
      }
    });
  });

  test("the check reports a small, a covered and a zooming control, and accepts a stretched one", async ({ page }) => {
    await page.setContent(`
      <style>
        body { margin: 60px } button { display: block; margin: 60px; padding: 0; border: 0 }
        #stretched { position: relative } #stretched::after { content: ""; position: absolute; inset: -14px }
        #wrap { position: relative; width: 44px; margin: 60px } #wrap button { margin: 0 }
        #cover { position: absolute; inset: 0 0 0 20px; background: red }
      </style>
      <button aria-label="small" style="width:44px;height:30px"></button>
      <button aria-label="stretched" id="stretched" style="width:16px;height:16px"></button>
      <button aria-label="big" style="width:44px;height:44px"></button>
      <button aria-label="off" disabled style="width:10px;height:10px"></button>
      <div id="wrap"><button aria-label="half covered" style="width:40px;height:44px"></button><div id="cover"></div></div>
      <div id="hidden" style="position:relative;width:60px;height:60px"><button aria-label="covered" style="width:60px;height:60px;margin:0"></button><div style="position:absolute;inset:0;background:red"></div></div>
      <input aria-label="zooms" style="height:44px;width:200px;font-size:14px" />
      <p>Read <a href="#x">the guide</a> first.</p>`);
    const names = (await findTouchProblems(page, 44)).map((p) => p.control.match(/"(.*)"/)?.[1]);
    expect(names).toEqual(["small", "half covered", "covered", "zooms"]);
  });
});

test.describe("tapping instead of a mouse", () => {
  /** Weeks no other spec plans (planner.spec.ts stays under 60 + 400). */
  const farWeek = () => addWeeks(currentWeekStart(), 500 + Math.floor(Math.random() * 400));

  test("the planner adds, moves and removes a meal with taps only", async ({ page }) => {
    await page.goto(`/planner?week=${farWeek()}`);
    await settled(page);
    const day = (label: string) => page.getByRole("button", { name: `Add a meal for ${label}`, exact: true }).locator("xpath=..");

    // Tapping the recipe's name must add it, not open the recipe.
    await page.getByRole("button", { name: "Add a meal for Mon", exact: true }).tap();
    const picker = page.getByRole("dialog", { name: "Add a meal" });
    const recipeName = (await picker.getByRole("heading", { level: 3 }).first().textContent()) ?? "";
    await picker.getByRole("heading", { level: 3 }).first().tap();
    await expect(day("Mon").getByRole("link", { name: recipeName })).toBeVisible({ timeout: 20_000 });
    expect(new URL(page.url()).pathname).toBe("/planner");

    const more = page.getByRole("button", { name: `Move or remove ${recipeName}`, exact: true });
    await more.tap();
    await page.getByRole("dialog").getByRole("button", { name: /^Move to Fri/ }).tap();
    await expect(day("Fri").getByRole("link", { name: recipeName })).toBeVisible({ timeout: 20_000 });
    await expect(day("Mon").getByRole("link", { name: recipeName })).toHaveCount(0);

    await more.tap();
    await page.getByRole("dialog").getByRole("button", { name: "Remove from plan" }).tap();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove from plan" }).tap();
    await expect(more).toHaveCount(0, { timeout: 20_000 });
  });

  test("a dashboard widget can be removed with a tap", async ({ page }) => {
    await page.goto("/dashboard");
    await settled(page);
    await page.getByRole("button", { name: "Edit widgets", exact: true }).tap();
    await page.getByRole("button", { name: "Remove Weather", exact: true }).tap();
    await expect(page.getByRole("button", { name: "Remove Weather", exact: true })).toHaveCount(0);
    // Nothing is saved before Done, so the shared demo dashboard keeps its widget.
    await page.getByRole("button", { name: "Cancel", exact: true }).tap();
    await expect(page.getByRole("button", { name: "Edit widgets", exact: true })).toBeVisible();
    await expect(page.getByText("Weather", { exact: true })).toBeVisible();
  });
});

test.describe("a screen that stays on", () => {
  test.use({ storageState: EMPTY_STORAGE });

  test("kiosk mode has no Log out button", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await page.goto("/dashboard");
    await expect(page.getByRole("button", { name: "Log out", exact: true })).toBeVisible();
    await page.goto("/kiosk");
    await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Log out", exact: true })).toHaveCount(0);
  });

  test("still saves after the access token has expired", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const name = `Touch ${Date.now()}`;
    await page.goto("/lists");
    await settled(page);
    await context.clearCookies({ name: "accessToken" });

    await page.getByRole("button", { name: "New list", exact: true }).first().tap();
    const dialog = page.getByRole("dialog", { name: "New list" });
    await dialog.getByRole("textbox").first().fill(name);
    await dialog.getByRole("button", { name: "Create", exact: true }).tap();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: `Delete ${name}`, exact: true }).tap();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete list", exact: true }).tap();
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  });

  test("an API call that crosses a session renewal still works", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const old = (await context.cookies()).find((c) => c.name === "refreshToken")!.value;
    await context.clearCookies({ name: "accessToken" });
    await page.goto("/lists"); // renews the session and uses the old refresh token up
    expect((await context.cookies()).find((c) => c.name === "refreshToken")!.value).not.toBe(old);
    const late = await fetch(`${baseURL}/api/lists`, { headers: { cookie: `refreshToken=${old}` } });
    expect(late.status).toBe(200);
  });

  test("shows new data by itself, but not while the server is down", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await page.clock.install();
    await page.goto("/lists");
    await settled(page);

    const name = `Fresh ${randomUUID().slice(0, 8)}`;
    const created = await page.request.post("/api/lists", { data: { name } });
    const { data } = (await created.json()) as { data: { id: string } };
    try {
      await page.route("**/api/health", (route) => route.abort());
      await page.clock.runFor(6 * 60_000);
      await expect(page.getByText(name, { exact: true })).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe("/lists");

      await page.unroute("**/api/health");
      // Keep the clock moving: on a busy machine a check can still be waiting for its answer when the time jumps.
      await expect(async () => {
        await page.clock.runFor(15_000);
        await expect(page.getByText(name, { exact: true })).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 20_000 });
    } finally {
      await page.request.delete(`/api/lists/${data.id}`);
    }
  });
});
