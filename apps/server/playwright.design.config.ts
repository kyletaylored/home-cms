/**
 * Browser tests of the built design system page (apps/site, /design/). Build the site first. The files are read straight
 * from its dist folder (SITE_DIST to use another one), so no server or port is needed.
 *
 * - `page` tests what the page does.
 * - `pictures` compares every section, light and dark, on a phone and a desktop, with pictures taken from another build.
 *   The pictures are never committed: text looks different on every system. Take them from `main` and compare on the same
 *   computer. CI does this for every pull request that touches the design (.github/workflows/design-pictures.yml).
 */
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e-design",
  outputDir: "./test-results/design",
  snapshotPathTemplate: "e2e-design/.pictures/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report/design" }]],
  use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, baseURL: "http://design.localhost/home-cms/" },
  projects: [
    { name: "page", testMatch: "page.spec.ts" },
    { name: "pictures", testMatch: "pictures.spec.ts" },
  ],
});
