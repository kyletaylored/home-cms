/**
 * Playwright config for the end-to-end browser tests (specs live in e2e/).
 *
 * Project / tag convention
 * - `obscura` (default): drives the Obscura headless browser over CDP. It does NOT hydrate React, so it only runs
 *   specs whose title contains the `@obscura` tag, i.e. server-rendered checks. Name tests like
 *   `test("dashboard renders @obscura", ...)`.
 * - `chromium-desktop` (1280x800), `chromium-tablet` (768x1024), `chromium-phone` (375x812): real Chromium. In
 *   `E2E_TIER=full` (default locally and on `main`), they run EVERY spec, tagged or not, except touch.spec.ts on
 *   phone. In `E2E_TIER=fast` (UI PRs), desktop runs every journey while tablet runs touch/kiosk/smoke and phone runs
 *   kiosk/smoke. In `E2E_TIER=smoke` (backend-only PRs), only Obscura and desktop smoke.spec.ts run (plus `setup`
 *   unless `E2E_SKIP_SETUP=1`).
 * - `E2E_SKIP_SETUP=1` omits the `setup` project and skips booting the second empty-database server on :3101.
 * - The tablet emulates a touch screen: `pointer: coarse` matches and `tap()` works. `chromium-tablet-landscape`
 *   (1024x768) is the same tablet turned round. Both run touch.spec.ts, and landscape runs nothing else, to keep
 *   CI short.
 * - All projects start logged in via e2e/.auth/admin.json (written by e2e/global-setup.ts).
 *
 * Servers: an isolated Next PRODUCTION build (`next build --webpack` into .next-e2e, then `next start`) on :3100 over
 * plain http with its own database (data/e2e.db), so the suite proves login works over http:// with NODE_ENV=production.
 * The first start takes a few minutes to build. Obscura runs on :9222 (started only when the obscura project is
 * selected). Set OBSCURA_BIN to override the obscura binary.
 */
import { defineConfig, devices } from "@playwright/test";
import type { WorkerOptions } from "./e2e/fixtures";

const E2E_PORT = 3100;
const OBSCURA_PORT = 9222;
const baseURL = `http://localhost:${E2E_PORT}`;
const cdpUrl = `http://127.0.0.1:${OBSCURA_PORT}`;
const storageState = "e2e/.auth/admin.json";

// Only start Obscura when the obscura project can run: no --project filter, or one that names it.
const projectArgs = process.argv.flatMap((arg, i, all) => {
  if (arg.startsWith("--project=")) return [arg.slice("--project=".length)];
  if (arg === "--project") return all[i + 1] ? [all[i + 1]] : [];
  return [];
});
const rawTier = process.env.E2E_TIER ?? "full";
if (rawTier !== "full" && rawTier !== "fast" && rawTier !== "smoke") {
  throw new Error(`Invalid E2E_TIER "${rawTier}". Expected "full", "fast", or "smoke".`);
}
const E2E_TIER: "full" | "fast" | "smoke" = rawTier;
const SKIP_SETUP = process.env.E2E_SKIP_SETUP === "1";

const needsObscura = projectArgs.length === 0 || projectArgs.includes("obscura");
const needsEmptyServer = !SKIP_SETUP && (projectArgs.length === 0 || projectArgs.includes("setup"));

// The setup wizard only runs once per database, so its spec has its own project and server on an empty database.
const EMPTY_PORT = 3101;
const SETUP_SPEC = /setup\.spec\.ts$/;
const SMOKE_SPEC = /smoke\.spec\.ts$/;
const KIOSK_SPEC = /kiosk\.spec\.ts$/;

// Evidence for PRs: every Chromium test ends with a screenshot, so CI's report shows each journey at all three
// viewports. Desktop also keeps a full trace (a step-by-step replay) of every test; tablet and phone keep one only
// on failure, which keeps the CI artifact small.
// `e2e:record` sets E2E_RECORD=1 to film one spec as a demo: video on at the viewport's own size, slowed down so
// it is watchable.
const RECORD = !!process.env.E2E_RECORD;

const TOUCH_SPEC = /touch\.spec\.ts$/;

const chromium = (
  name: string,
  width: number,
  height: number,
  trace: "on" | "retain-on-failure",
  { hasTouch = false } = {},
) => ({
  name,
  testIgnore: hasTouch ? SETUP_SPEC : [SETUP_SPEC, TOUCH_SPEC],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width, height },
    hasTouch,
    storageState,
    screenshot: "on" as const,
    trace,
    video: RECORD ? { mode: "on" as const, size: { width, height } } : ("retain-on-failure" as const),
    ...(RECORD ? { launchOptions: { slowMo: 300 } } : {}),
  },
});

export default defineConfig<object, WorkerOptions>({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  globalSetup: "./e2e/global-setup.ts",
  // Parallel logins (bcrypt) can be slow on a busy machine, so give assertions more than the default 5s.
  expect: { timeout: 10_000 },
  // slowMo in record mode multiplies the time of every action, so the longer journeys need more than 30s.
  ...(RECORD ? { timeout: 180_000 } : {}),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    {
      name: "obscura",
      grep: /@obscura/,
      testIgnore: SETUP_SPEC,
      use: { storageState, cdpUrl },
    },
    {
      ...chromium("chromium-desktop", 1280, 800, "on"),
      ...(E2E_TIER === "smoke" ? { testMatch: SMOKE_SPEC } : {}),
    },
    ...(E2E_TIER === "smoke"
      ? []
      : [
          {
            ...chromium("chromium-tablet", 768, 1024, "retain-on-failure", { hasTouch: true }),
            ...(E2E_TIER === "fast" ? { testMatch: [TOUCH_SPEC, KIOSK_SPEC, SMOKE_SPEC] } : {}),
          },
          {
            ...chromium("chromium-tablet-landscape", 1024, 768, "retain-on-failure", { hasTouch: true }),
            testMatch: TOUCH_SPEC,
          },
          {
            ...chromium("chromium-phone", 375, 812, "retain-on-failure"),
            ...(E2E_TIER === "fast" ? { testMatch: [KIOSK_SPEC, SMOKE_SPEC] } : {}),
          },
        ]),
    ...(SKIP_SETUP
      ? []
      : [
          {
            // C1: the setup wizard, on its own server with an empty database and no session.
            name: "setup",
            testMatch: SETUP_SPEC,
            use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, baseURL: `http://localhost:${EMPTY_PORT}` },
          },
        ]),
  ],
  webServer: [
    {
      command: "pnpm run e2e:server",
      url: `${baseURL}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 600_000, // includes `next build`
      stdout: "ignore",
      stderr: "pipe",
    },
    // Reuses the build from e2e:server above (web servers start in order) with an empty, migrated database that
    // is recreated on every start. Never reused: setup can only run once per database.
    ...(needsEmptyServer
      ? [
          {
            command: "pnpm run e2e:start:empty",
            url: `http://localhost:${EMPTY_PORT}/setup`,
            reuseExistingServer: false,
            timeout: 120_000,
            stdout: "ignore" as const,
            stderr: "pipe" as const,
          },
        ]
      : []),
    ...(needsObscura
      ? [
          {
            command: `"${process.env.OBSCURA_BIN ?? "obscura"}" serve --port ${OBSCURA_PORT} --allow-private-network`,
            url: `${cdpUrl}/json/version`,
            reuseExistingServer: !process.env.CI,
            timeout: 30_000,
          },
        ]
      : []),
  ],
});
