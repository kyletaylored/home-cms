import { test as base } from "@playwright/test";

export type WorkerOptions = { cdpUrl: string | undefined };

/**
 * `test` for all specs. When a project sets `cdpUrl` (the obscura project), the worker-scoped `browser` fixture
 * connects to that CDP endpoint once per worker instead of launching Chromium. Each test still gets a fresh context
 * (with the project's storageState) and the normal `page`.
 */
export const test = base.extend<{ skipClientScripts: void }, WorkerOptions>({
  cdpUrl: [undefined, { option: true, scope: "worker" }],
  // Obscura runs a production bundle only partly (React throws hydration error #418 and can blank server-rendered
  // content), so on that project the Next client scripts are served empty: it stays a pure server-rendered check.
  // Real hydration is covered by the Chromium projects.
  skipClientScripts: [
    async ({ context, cdpUrl }, use) => {
      if (cdpUrl) {
        await context.route(/\/_next\/static\/.*\.js(\?.*)?$/, (route) =>
          route.fulfill({ status: 200, contentType: "application/javascript", body: "" }),
        );
      }
      await use();
    },
    { auto: true },
  ],
  browser: [
    async ({ playwright, cdpUrl, headless, channel, launchOptions }, use) => {
      // Pass Playwright's own launch settings through, so --headed, --debug and launchOptions still apply.
      const browser = cdpUrl
        ? await playwright.chromium.connectOverCDP(cdpUrl)
        : await playwright.chromium.launch({ headless, channel, ...launchOptions });
      await use(browser);
      await browser.close(); // For a CDP connection this only disconnects; Obscura keeps running.
    },
    { scope: "worker", timeout: 0 },
  ],
});
export { expect } from "@playwright/test";
