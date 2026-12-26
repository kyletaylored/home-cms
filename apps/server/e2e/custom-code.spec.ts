import type { Page } from "@playwright/test";
import { DEMO_PASSWORD, DEMO_USERNAME } from "../src/lib/db/demo-credentials";
import { test, expect } from "./fixtures";

/**
 * Settings > Custom code, for real: pasted scripts and styles must run in the browser. Other specs share this server and
 * load the code too, so it does nothing they can notice. It only breaks pages for a browser with the e2e_break cookie.
 */
type Ran = Window & { e2eInline?: string; e2eExternal?: boolean };

const ran = (page: Page) =>
  page.evaluate(() => ({
    inline: (window as Ran).e2eInline,
    external: (window as Ran).e2eExternal ?? false,
    style: getComputedStyle(document.documentElement).getPropertyValue("--e2e-custom-code").trim(),
  }));

test("custom code runs on every page but Settings, and can be removed when it breaks the app", async ({ page, context, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "one setting for the whole server, so one browser at a time");

  // The external script is a data: address, so other specs never wait for a server that this one has already stopped.
  const code = `<!-- pasted -->
<script>
  window.e2eInline = "before the app: " + (document.querySelector("main") === null);
  if (document.cookie.includes("e2e_break=1")) {
    document.documentElement.style.display = "none";
  }
</script>
<script src="data:text/javascript,window.e2eExternal=true"></script>
<style>:root { --e2e-custom-code: on; }</style>`;
  const nothing = { inline: undefined, external: false, style: "" };
  const everything = { inline: "before the app: true", external: true, style: "on" };

  try {
    await page.goto("/settings");
    const section = page.locator("#custom-code");
    await section.getByLabel("HTML for every page").fill(code);
    await section.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Custom code saved", { exact: true })).toBeVisible();

    // Runs on a full load, on more than one page, and in kiosk mode.
    for (const path of ["/dashboard", "/chores", "/no-such-page", "/kiosk"]) {
      await page.goto(path);
      await expect.poll(() => ran(page), path).toEqual(everything);
    }
    await page.goto("/kiosk/exit");

    // Doesn't load where someone signs in or repairs it.
    await page.goto("/settings");
    await expect(section.getByLabel("HTML for every page")).toHaveValue(code);
    expect(await ran(page)).toEqual(nothing);
    const signedOut = await context.browser()!.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    const visitor = await signedOut.newPage();
    for (const path of ["/no-such-page", "/forgot-password", "/login"]) {
      await visitor.goto(path);
      expect(await ran(visitor), path).toEqual(nothing);
    }

    // Starts right after signing in, and stops when signing out.
    await visitor.getByLabel("Username or email").fill(DEMO_USERNAME);
    await visitor.getByRole("textbox", { name: "Password" }).fill(DEMO_PASSWORD);
    await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(visitor).toHaveURL(/\/dashboard$/);
    await expect.poll(() => ran(visitor)).toEqual(everything);
    await visitor.getByRole("button", { name: "Log out" }).click();
    await expect(visitor).toHaveURL(/\/login$/);
    await expect.poll(() => ran(visitor)).toEqual(nothing);

    // Starts on a kitchen screen as soon as it is set up.
    const created = await page.request.post("/api/devices", { data: { name: "Custom code screen" } });
    const { device, setupUrl } = (await created.json()).data;
    await visitor.goto(`/pair${new URL(setupUrl).hash}`);
    expect(await ran(visitor)).toEqual(nothing);
    await visitor.getByRole("button", { name: "Set up this screen" }).click();
    await expect(visitor).toHaveURL(/\/dashboard$/);
    await expect.poll(() => ran(visitor)).toEqual(everything);
    await page.request.delete(`/api/devices/${device.id}`);
    await signedOut.close();

    // Code that hides every page: a fresh load of Settings still works, and the code can be removed there.
    await context.addCookies([{ name: "e2e_break", value: "1", url: baseURL! }]);
    await page.goto("/dashboard");
    await expect(page.locator("h1")).toBeHidden();
    expect((await ran(page)).inline).toBe(everything.inline);
    await page.goto("/settings");
    await section.getByLabel("HTML for every page").fill("");
    await section.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Custom code removed", { exact: true })).toBeVisible();
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
    expect(await ran(page)).toEqual(nothing);
  } finally {
    await page.request.patch("/api/settings", { data: { custom_code: "" } });
  }
});
