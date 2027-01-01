import { test, expect } from "./fixtures";

/**
 * A kitchen screen that works without a login: a parent adds it in Settings, the tablet opens the link, and removing
 * it ends its access. The tablet is a second browser context without the admin's session.
 */
test("a tablet is set up with a link, shows the everyday pages, and stops when it is removed", async ({ page, browser, baseURL }, testInfo) => {
  const name = `Kitchen ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/settings");
  await page.waitForLoadState("networkidle"); // before that, React may still clear what is typed
  const section = page.locator("#screens");
  await section.getByLabel("Screen name").fill(name);
  await section.getByRole("button", { name: "Add screen" }).click();
  await expect(section.getByRole("img", { name: `QR code that sets up ${name}` })).toBeVisible();
  const link = await section.getByLabel("Setup link").inputValue();
  expect(link).toContain("/pair#token=");

  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, viewport: page.viewportSize() });
  try {
    const tablet = await context.newPage();
    const failed: string[] = [];
    tablet.on("response", (res) => {
      if (res.status() >= 400) failed.push(`${res.status()} ${new URL(res.url()).pathname}`);
    });

    await tablet.goto(link);
    await tablet.getByRole("button", { name: "Set up this screen" }).click();
    await expect(tablet).toHaveURL(/\/dashboard$/);
    await expect(section.getByText(`${name} is set up`)).toBeVisible({ timeout: 15_000 });

    // Everyday pages open without asking the API for anything a screen may not have.
    for (const path of ["/", "/dashboard", "/calendar", "/chores", "/rewards", "/polls", "/recipes", "/lists"]) {
      await tablet.goto(path);
      await tablet.waitForLoadState("networkidle");
      expect(new URL(tablet.url()).pathname).toBe(path === "/" ? "/dashboard" : path);
    }
    expect(failed).toEqual([]);
    await tablet.goto("/recipes");
    await expect(tablet.getByRole("link", { name: "New recipe" })).toHaveCount(0);
    await tablet.goto("/lists");
    await expect(tablet.getByRole("button", { name: "New list" })).toHaveCount(0);

    // Everything else goes back to Home, also after leaving kiosk mode.
    await tablet.goto("/kiosk/exit");
    for (const path of ["/settings", "/users", "/profile", "/planner", "/family", "/recipes/new", "/chores/manage", "/rewards/manage"]) {
      await tablet.goto(path);
      await expect(tablet, `${path} is closed to a screen`).toHaveURL(/\/dashboard$/);
    }
    const settings = await tablet.request.get("/api/settings");
    expect(settings.status()).toBe(401);

    // The link works once.
    const again = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    const other = await again.newPage();
    await other.goto(link);
    await other.getByRole("button", { name: "Set up this screen" }).click();
    await expect(other.getByRole("alert").filter({ hasText: "already used" })).toBeVisible();
    await expect(other.getByLabel("Setup code")).toBeVisible();
    // A newer link opened in the same tab only changes the part after "#", and is tried again.
    await other.evaluate(() => (window.location.hash = "#token=newer"));
    await expect(other.getByLabel("Setup code")).toHaveCount(0);
    await again.close();

    await section.getByRole("button", { name: `Remove ${name}` }).click();
    await page.getByRole("button", { name: "Remove screen" }).click();
    await expect(section.getByText(name)).toHaveCount(0);
    await tablet.goto("/dashboard");
    await expect(tablet).toHaveURL(/\/login/);
  } finally {
    await context.close();
  }
});

test("a setup code typed on the tablet works, and a wrong one says so", async ({ page, browser, baseURL }, testInfo) => {
  const name = `Code ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/settings");
  await page.waitForLoadState("networkidle"); // before that, React may still clear what is typed
  const section = page.locator("#screens");
  await section.getByLabel("Screen name").fill(name);
  await section.getByRole("button", { name: "Add screen" }).click();
  const code = await section.getByTestId("screen-setup-code").innerText();

  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const tablet = await context.newPage();
  await tablet.goto("/pair");
  await tablet.getByRole("button", { name: "Enter a setup code instead" }).click();
  await tablet.getByLabel("Setup code").fill("000-000");
  await tablet.getByRole("button", { name: "Set up this screen" }).click();
  await expect(tablet.getByRole("alert").filter({ hasText: "wrong, expired or already used" })).toBeVisible();
  await tablet.getByLabel("Setup code").fill(code.toLowerCase());
  await tablet.getByRole("button", { name: "Set up this screen" }).click();
  await expect(tablet).toHaveURL(/\/dashboard$/);
  await context.close();

  await section.getByRole("button", { name: `Remove ${name}` }).click();
  await page.getByRole("button", { name: "Remove screen" }).click();
  await expect(section.getByText(name)).toHaveCount(0);
});

test("a tablet shows a code, and a parent approves it from their phone", async ({ page, browser, baseURL }, testInfo) => {
  const name = `Asked ${testInfo.project.name} ${Date.now()}`;
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, viewport: page.viewportSize() });
  try {
    const tablet = await context.newPage();
    await tablet.goto("/pair");
    await expect(tablet.getByRole("img", { name: "QR code for a parent's phone" })).toBeVisible();
    const code = await tablet.getByTestId("approval-code").innerText();

    // The address in the QR code. Signed out, it asks for a login.
    const address = `/pair/approve?code=${code.replace("-", "")}`;
    const stranger = await context.newPage();
    await stranger.goto(address);
    await expect(stranger.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(stranger.getByLabel("Screen name")).toHaveCount(0);

    await page.goto(address);
    await expect(page.getByText(code)).toBeVisible();
    await page.waitForLoadState("networkidle"); // before that, React may still clear what is typed
    await page.getByLabel("Screen name").fill(name);
    await page.getByRole("button", { name: "Set up this screen" }).click();
    await expect(page.getByText(`${name} is approved`)).toBeVisible();
    await expect(tablet).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

    await page.goto(address);
    await expect(page.getByText("No tablet is waiting with this code")).toBeVisible();
    await page.goto("/settings#screens");
    await page.getByRole("button", { name: `Remove ${name}` }).click();
    await page.getByRole("button", { name: "Remove screen" }).click();
    await tablet.goto("/dashboard");
    await expect(tablet).toHaveURL(/\/login/);
  } finally {
    await context.close();
  }
});
