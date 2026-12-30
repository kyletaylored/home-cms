import type { Page } from "@playwright/test";
import { DEFAULT_THEME, themeColors } from "@home-cms/shared";
import { test, expect } from "./fixtures";

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--background").trim());

test("an admin picks a theme, and every page loads with it", async ({ page, browser, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "one setting for the whole server, so one browser at a time");
  const harbor = { surface: "cool", accent: "#1f4e8c" } as const;

  try {
    await page.goto("/settings");
    const section = page.locator("#appearance");
    await section.getByRole("button", { name: "Harbor" }).click();
    await section.getByLabel("Light or dark").click();
    await page.getByRole("option", { name: "Match each device" }).click();
    await expect(section.getByTestId("theme-preview-light")).toBeVisible();
    await expect(section.getByTestId("theme-preview-dark")).toBeVisible();
    expect(await background(page), "nothing changes before saving").toBe(themeColors(DEFAULT_THEME, "light").background);

    await section.getByRole("button", { name: "Save theme" }).click();
    await expect.poll(() => background(page), "the open page follows").toBe(themeColors(harbor, "light").background);

    // Signed out too, and in the HTML itself, so no page shows the default first.
    const signedOut = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, colorScheme: "dark" });
    const login = await signedOut.newPage();
    const html = await (await login.goto("/login"))!.text();
    expect(html).toContain(`--background:${themeColors(harbor, "dark").background}`);
    expect(await background(login)).toBe(themeColors(harbor, "dark").background);
    await signedOut.close();
  } finally {
    await page.request.patch("/api/settings", { data: { theme: JSON.stringify(DEFAULT_THEME) } });
  }
});
