import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { test, expect } from "./fixtures";

test("the browser says the web app can be installed", async ({ baseURL }) => {
  // Test pages normally run in a private window, where Chromium refuses every install, so this needs a real profile.
  const profile = await mkdtemp(join(tmpdir(), "home-cms-install-"));
  const context = await chromium.launchPersistentContext(profile, { channel: "chromium", baseURL });
  try {
    const page = await context.newPage();
    // Signed out on purpose: the sign-in page is the first one a new phone shows.
    await page.goto("/login");
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);

    const cdp = await context.newCDPSession(page);
    const manifest = await cdp.send("Page.getAppManifest");
    expect(manifest.url).toBe(`${baseURL}/manifest.webmanifest`);
    expect(manifest.errors).toEqual([]);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors).toEqual([]);
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});

test("the web app has no service worker and no offline copy of its pages", async ({ page }) => {
  await page.goto("/dashboard");
  // Wait until the page has finished loading, since a service worker would be registered by its scripts.
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  expect(await page.evaluate(async () => (await caches.keys()).length)).toBe(0);
});
