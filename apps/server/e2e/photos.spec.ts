import type { Photo } from "@home-cms/shared";
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const MINUTE = 60_000;

/** Lets time pass, then goes on in small steps: the page asks the server before it shows anything, and that takes real time. */
async function leaveAlone(page: Page, minutes: number, shows: Locator) {
  await page.clock.runFor(minutes * MINUTE - 20_000);
  await expect(shows).toHaveCount(0);
  await expect(async () => {
    await page.clock.runFor(5_000);
    await expect(shows).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
}

/** A parent adds photos, and a kitchen screen without a login shows them when nobody touches it. */
test("photos show on an idle kitchen screen, and a dim clock at night", async ({ page, browser, baseURL }, testInfo) => {
  const screenName = `Photos ${testInfo.project.name} ${Date.now()}`;
  const list = async () => (await (await page.request.get("/api/photos")).json()).data as Photo[];
  const before = new Set((await list()).map((photo) => photo.id));
  const mine = async () => (await list()).filter((photo) => !before.has(photo.id));
  const idleSetting = (value: object) => page.request.patch("/api/settings", { data: { idle_screen: JSON.stringify(value) } });

  await page.goto("/family");
  await page.getByRole("link", { name: "Photos" }).click();
  await expect(page).toHaveURL(/\/family\/photos$/);
  await page.waitForLoadState("networkidle");
  const picture = await page.screenshot();
  await page.getByLabel("Photos to add").setInputFiles([
    { name: "beach.png", mimeType: "image/png", buffer: picture },
    { name: "garden.png", mimeType: "image/png", buffer: picture },
    { name: "broken.heic", mimeType: "image/heic", buffer: Buffer.from("not a picture") },
  ]);
  await expect(page.getByText("2 photos added", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("alert").filter({ hasText: "broken.heic" })).toBeVisible();
  const [hidden, shown] = await mine();
  const file = await page.request.get(`/api/photos/${shown!.id}/image`);
  expect(file.headers()["content-type"]).toBe("image/jpeg");
  expect(shown!.addedByMemberId).not.toBeNull();

  // The last one added is first in the list.
  const first = page.getByTestId("photo").first();
  await first.getByRole("button", { name: /^Hide / }).click();
  await expect(first.getByText("Hidden", { exact: true })).toBeVisible();
  expect((await mine()).find((photo) => photo.id === hidden!.id)?.hidden).toBe(true);

  const { data: device } = await (await page.request.post("/api/devices", { data: { name: screenName } })).json();
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, viewport: page.viewportSize() });
  try {
    const tablet = await context.newPage();
    expect((await tablet.request.post("/api/devices/pair", { data: { code: device.code } })).ok()).toBe(true);
    expect((await tablet.request.get(`/api/photos/${hidden!.id}/image`)).status()).toBe(404);
    const idle = tablet.getByTestId("idle-screen");

    await tablet.clock.install();
    await tablet.goto("/calendar");
    await tablet.waitForLoadState("networkidle");
    await leaveAlone(tablet, 5, idle);
    await expect(idle.locator("img").first()).toBeVisible();
    await idle.click();
    await expect(idle).toHaveCount(0);
    await expect(tablet).toHaveURL(/\/dashboard$/);

    // Without the server, a tap closes the photos and stays on the page instead of a browser error.
    await tablet.goto("/lists");
    await tablet.waitForLoadState("networkidle");
    await leaveAlone(tablet, 5, idle);
    await tablet.route("**/api/health", (route) => route.abort());
    await idle.click();
    await expect(idle).toHaveCount(0);
    await tablet.unroute("**/api/health");
    await expect(tablet).toHaveURL(/\/lists$/);

    // Photos that can't be loaded don't open it at all.
    await tablet.route("**/api/photos/*/image", (route) => route.abort());
    await tablet.clock.runFor(6 * MINUTE);
    await tablet.waitForTimeout(1_000);
    await tablet.clock.runFor(10_000);
    await expect(idle).toHaveCount(0);
    await tablet.unroute("**/api/photos/*/image");

    // At night there is only a clock, and a key works like a tap.
    expect((await idleSetting({ delayMinutes: 10, night: { from: "00:00", to: "23:59" } })).ok()).toBe(true);
    await tablet.goto("/lists");
    await tablet.waitForLoadState("networkidle");
    // The page refreshes itself in these ten minutes, which mustn't start the wait again.
    await leaveAlone(tablet, 10, tablet.getByTestId("night-clock"));
    await expect(idle.locator("img")).toHaveCount(0);
    await tablet.keyboard.press("Enter");
    await expect(idle).toHaveCount(0);

    expect((await idleSetting({ delayMinutes: 0, night: null })).ok()).toBe(true);
    await tablet.goto("/dashboard");
    await tablet.waitForLoadState("networkidle");
    await tablet.clock.runFor(15 * MINUTE);
    await expect(idle).toHaveCount(0);
  } finally {
    await context.close();
    await idleSetting({ delayMinutes: 5, night: null });
    const { data } = await (await page.request.get("/api/devices")).json();
    for (const { id, name } of data as { id: string; name: string }[]) {
      if (name === screenName) await page.request.delete(`/api/devices/${id}`);
    }
  }

  await first.getByRole("button", { name: /^Delete / }).click();
  await page.getByRole("button", { name: "Delete photo" }).click();
  await expect.poll(async () => (await mine()).map((photo) => photo.id)).toEqual([shown!.id]);
  await page.request.delete(`/api/photos/${shown!.id}`);
});

test("an admin sets the idle screen", async ({ page }) => {
  await page.goto("/settings");
  await page.waitForLoadState("networkidle");
  const section = page.locator("#idle-screen");
  await section.getByLabel("At night").click();
  await page.getByRole("option", { name: "Only a dim clock" }).click();
  await expect(section.getByLabel("Night starts")).toHaveValue("22:00");
  await section.getByLabel("Night ends").fill("06:30");
  try {
    await section.getByRole("button", { name: "Save idle screen" }).click();
    await expect(page.getByText("Idle screen saved", { exact: true }).first()).toBeVisible();
    await page.reload();
    await expect(section.getByLabel("Night ends")).toHaveValue("06:30");
  } finally {
    await page.request.patch("/api/settings", { data: { idle_screen: '{"delayMinutes":5,"night":null}' } });
  }
});
