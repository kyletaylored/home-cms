/**
 * Captures the real app screens for the marketing page, the demo tour and the design system page.
 *
 * Writes apps/site/src/assets/screens/<slug>-<width>.jpg at 1280, 768 and 375 px (viewport screenshots, JPEG
 * quality 80). Skipped unless DESIGN_SCREENS=1, so the normal e2e run never writes images. Run with:
 *   pnpm --filter server e2e:screens
 *
 * Only the chromium-desktop project captures; the other Chromium projects skip, so each screen is written once.
 * `setup` needs the empty-database server on :3101, so that script also selects the `setup` project (its own specs
 * are filtered out by --grep).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { callTool } from "./assistants";
import { test, expect } from "./fixtures";

const ENABLED = process.env.DESIGN_SCREENS === "1";
const OUT_DIR = fileURLToPath(new URL("../../site/src/assets/screens/", import.meta.url));
const AUTH_FILE = fileURLToPath(new URL("./.auth/admin.json", import.meta.url));
const EMPTY_STORAGE = { cookies: [], origins: [] };
const EMPTY_BASE_URL = "http://localhost:3101";

const VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 768, height: 1024 },
  { width: 375, height: 812 },
] as const;

type Server = "demo" | "empty";
type Screen = {
  slug: string;
  /** A path, or "first-recipe" for the first demo recipe's detail page. */
  path: string;
  /** Signed in with the demo admin (true) or signed out (false). */
  signedIn: boolean;
  server: Server;
  /** Open /kiosk first, so the screen is captured the way a shared kitchen tablet shows it. */
  kiosk?: boolean;
  /** Add demo content through the API first, for a screen the demo seed leaves empty. */
  prepare?: (page: Page) => Promise<void>;
};

const DEMO_LISTS = [
  { name: "Camping trip", icon: "⛺", items: ["Tent and pegs", "Sleeping bags", "Head torches", "Marshmallows"] },
  { name: "Packing for Grandma's", icon: "🧳", items: ["Chargers", "Swimming things", "Board game"] },
];

async function addDemoLists(page: Page) {
  const existing = await (await page.request.get("/api/lists")).json();
  if (existing.data.length > 0) return;
  for (const { items, ...list } of DEMO_LISTS) {
    const created = await page.request.post("/api/lists", { data: list });
    expect(created.status(), `create list ${list.name}`).toBe(201);
    const { id } = (await created.json()).data;
    for (const label of items) {
      expect((await page.request.post(`/api/lists/${id}/items`, { data: { label } })).status()).toBe(201);
    }
  }
}

/** One open poll with one vote in, and one that has ended. */
async function addDemoPolls(page: Page) {
  if ((await (await page.request.get("/api/polls")).json()).data.length > 0) return;
  const members = (await (await page.request.get("/api/family-members")).json()).data as { id: string }[];
  const start = async (question: string, options: (string | { recipeId: string })[], votes: number[]) => {
    const created = await page.request.post("/api/polls", { data: { question, options, memberIds: members.map((m) => m.id) } });
    expect(created.status(), `start poll ${question}`).toBe(201);
    const poll = (await created.json()).data;
    for (const [i, choice] of votes.entries()) {
      const data = { memberId: members.at(-1 - i)!.id, optionId: poll.options[choice].id };
      expect((await page.request.put(`/api/polls/${poll.id}/vote`, { data })).status()).toBe(200);
    }
    return poll.id as string;
  };
  const recipes = (await (await page.request.get("/api/recipes?limit=50")).json()).data.items as { id: string; avoidanceFlags?: unknown[] }[];
  const flagged = recipes.find((recipe) => recipe.avoidanceFlags?.length === 1) ?? recipes[0]!;
  const plain = recipes.find((recipe) => !recipe.avoidanceFlags?.length && recipe !== flagged)!;
  const ended = await start("What do we watch on movie night?", ["Paddington", "Toy Story", "The Lion King"], [1, 1, 0]);
  expect((await page.request.post(`/api/polls/${ended}/close`)).status()).toBe(200);
  await start("What's for dinner on Friday?", [{ recipeId: plain.id }, { recipeId: flagged.id }, "Eat out"], [0]);
}

/** Three drawn landscapes, so the captures need no real photos. */
async function addDemoPhotos(page: Page) {
  if ((await (await page.request.get("/api/photos")).json()).data.length > 0) return;
  await page.goto("/family/photos");
  await page.waitForLoadState("networkidle");
  const files = await page.evaluate(() => {
    const scenes = [
      { sky: ["#7db4dc", "#fbe3c0"], sun: [1050, 380, "#fff3d6"], hills: ["#8fa9b8", "#5f8a7a", "#2f5d4c"], water: "#5b93b3" },
      { sky: ["#f2a65a", "#f9dcc4"], sun: [500, 560, "#fff0c9"], hills: ["#b56576", "#6d597a", "#355070"], water: "#c9806a" },
      { sky: ["#a9d6e5", "#edf6f9"], sun: [1250, 260, "#ffffff"], hills: ["#a3b18a", "#588157", "#3a5a40"], water: "" },
    ] as const;
    return scenes.map(({ sky, sun, hills, water }, scene) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 1000;
      const draw = canvas.getContext("2d")!;
      const air = draw.createLinearGradient(0, 0, 0, 700);
      air.addColorStop(0, sky[0]);
      air.addColorStop(1, sky[1]);
      draw.fillStyle = air;
      draw.fillRect(0, 0, 1600, 1000);
      draw.fillStyle = sun[2];
      draw.beginPath();
      draw.arc(sun[0], sun[1], 70, 0, Math.PI * 2);
      draw.fill();
      hills.forEach((color, layer) => {
        draw.fillStyle = color;
        draw.beginPath();
        draw.moveTo(0, 1000);
        for (let x = 0; x <= 1600; x += 10) {
          const wave = Math.sin(x / (260 - layer * 50) + scene * 2 + layer * 1.7) + 0.4 * Math.sin(x / 90 + layer + scene);
          draw.lineTo(x, 520 + layer * 90 - wave * (90 - layer * 20));
        }
        draw.lineTo(1600, 1000);
        draw.fill();
      });
      if (water) {
        draw.fillStyle = water;
        draw.fillRect(0, 760, 1600, 240);
        draw.fillStyle = "rgb(255 255 255 / 0.25)";
        for (let i = 0; i < 40; i++) draw.fillRect((i * 617) % 1600, 775 + ((i * i * 37) % 215), 40 + ((i * 31) % 90), 3);
      }
      return canvas.toDataURL("image/jpeg", 0.9).split(",")[1]!;
    });
  });
  // The lake last, so it is first in the list.
  for (const [i, file] of [...files].reverse().entries()) {
    const added = await page.request.post("/api/photos", {
      multipart: {
        image: { name: `photo-${i}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(file, "base64") },
        takenAt: `2026-0${6 + i}-1${i}T12:00:00Z`,
      },
    });
    expect(added.status(), "add a photo").toBe(201);
  }
}

const SCREENS: Screen[] = [
  { slug: "dashboard", path: "/dashboard", signedIn: true, server: "demo" },
  { slug: "recipes", path: "/recipes", signedIn: true, server: "demo" },
  { slug: "recipe-detail", path: "first-recipe", signedIn: true, server: "demo" },
  { slug: "recipe-new", path: "/recipes/new", signedIn: true, server: "demo" },
  { slug: "shopping", path: "/shopping", signedIn: true, server: "demo" },
  { slug: "calendar", path: "/calendar", signedIn: true, server: "demo" },
  { slug: "planner", path: "/planner", signedIn: true, server: "demo" },
  { slug: "chores", path: "/chores", signedIn: true, server: "demo" },
  { slug: "chores-manage", path: "/chores/manage", signedIn: true, server: "demo" },
  { slug: "lists", path: "/lists", signedIn: true, server: "demo", prepare: addDemoLists },
  { slug: "polls", path: "/polls", signedIn: true, server: "demo", prepare: addDemoPolls },
  { slug: "photos", path: "/family/photos", signedIn: true, server: "demo", prepare: addDemoPhotos },
  { slug: "kiosk", path: "/dashboard", signedIn: true, server: "demo", kiosk: true },
  { slug: "rewards", path: "/rewards", signedIn: true, server: "demo" },
  { slug: "family", path: "/family", signedIn: true, server: "demo" },
  { slug: "settings", path: "/settings", signedIn: true, server: "demo" },
  { slug: "setup", path: "/setup", signedIn: false, server: "empty" },
  { slug: "login", path: "/login", signedIn: false, server: "demo" },
  { slug: "not-found", path: "/this-page-does-not-exist", signedIn: true, server: "demo" },
];

/** The first recipe detail link on /recipes, mirroring the lookup in e2e/smoke.spec.ts. */
async function firstRecipePath(page: Page): Promise<string> {
  await page.goto("/recipes");
  await page.waitForLoadState("networkidle");
  const href = await page.locator('a[href^="/recipes/"]').evaluateAll((links) =>
    links
      .map((link) => link.getAttribute("href"))
      .find((h) => h !== null && /^\/recipes\/[^/]+$/.test(h) && h !== "/recipes/new" && h !== "/recipes/generate"),
  );
  if (!href) throw new Error("no recipe detail link found on /recipes");
  return href;
}

test.describe("design screens", () => {
  test.skip(!ENABLED, "Capture only: run `pnpm --filter server e2e:screens` (sets DESIGN_SCREENS=1)");

  for (const screen of SCREENS) {
    test(`design screens ${screen.slug}`, async ({ browser, baseURL }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium-desktop", "captured once, in chromium-desktop");

      const context = await browser.newContext({
        baseURL: screen.server === "empty" ? EMPTY_BASE_URL : baseURL,
        storageState: screen.signedIn ? AUTH_FILE : EMPTY_STORAGE,
        reducedMotion: "reduce",
        viewport: VIEWPORTS[0],
      });
      try {
        const page = await context.newPage();
        mkdirSync(OUT_DIR, { recursive: true });

        // The same time of day in every capture, so a new one only differs where the app does. The date
        // stays today's: the demo data is dated around it.
        const evening = new Date();
        evening.setHours(17, 30, 0, 0);
        await page.clock.setFixedTime(evening);
        if (screen.kiosk) await page.goto("/kiosk");
        await screen.prepare?.(page);

        let path = screen.path;
        if (path === "first-recipe") path = await firstRecipePath(page);

        for (const { width, height } of VIEWPORTS) {
          await page.setViewportSize({ width, height });
          const response = await page.goto(path);
          expect(response?.status(), `HTTP status for ${path} at ${width}px`).toBeLessThan(500);
          await page.waitForLoadState("networkidle");
          await page.evaluate(() => document.fonts.ready);
          // A redirect (to /login when signed out, or /setup) would capture the wrong screen.
          expect(new URL(page.url()).pathname, `final URL for ${screen.slug}`).toBe(path);

          await page.screenshot({
            path: join(OUT_DIR, `${screen.slug}-${width}.jpg`),
            type: "jpeg",
            quality: 80,
            fullPage: false,
          });
        }
      } finally {
        await context.close();
      }
    });
  }

  // The kitchen screen after nobody touched it for five minutes.
  test("design screens idle-screen", async ({ browser, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "captured once, in chromium-desktop");
    const context = await browser.newContext({ baseURL, storageState: AUTH_FILE, reducedMotion: "reduce", viewport: VIEWPORTS[0] });
    try {
      const page = await context.newPage();
      await addDemoPhotos(page);
      // Always the same photo, whatever order the slideshow picks.
      await page.route("**/api/idle-screen", async (route) => {
        const response = await route.fetch();
        const json = await response.json();
        json.data.photoIds = json.data.photoIds.slice(0, 1);
        await route.fulfill({ response, json });
      });
      const morning = new Date();
      morning.setHours(8, 5, 0, 0);
      await page.clock.install({ time: morning });
      await page.goto("/kiosk");
      await page.waitForLoadState("networkidle");
      await page.clock.runFor(290_000);
      const idle = page.getByTestId("idle-screen");
      await expect(async () => {
        await page.clock.runFor(5_000);
        await expect(idle).toBeVisible({ timeout: 1_000 });
      }).toPass();
      await expect(idle.locator("img")).toHaveJSProperty("naturalWidth", 1600);
      for (const { width, height } of VIEWPORTS) {
        await page.setViewportSize({ width, height });
        await page.screenshot({ path: join(OUT_DIR, `idle-screen-${width}.jpg`), type: "jpeg", quality: 80 });
      }
    } finally {
      await context.close();
    }
  });

  // One part of a page rather than a whole screen: Settings > Screens while a tablet is being set up.
  test("design screens screens-setup", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "captured once, in chromium-desktop");
    // Show an address like the one at home. At localhost, Settings warns that a tablet can't open it.
    await page.route("**/api/devices", async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      if (json.data?.setupUrl) json.data.setupUrl = json.data.setupUrl.replace(/^http:\/\/[^/]+/, "http://192.168.1.50:4663");
      await route.fulfill({ response, json });
    });
    await page.goto("/settings");
    const section = page.locator("#screens");
    await section.getByLabel("Screen name").fill("Kitchen tablet");
    await section.getByRole("button", { name: "Add screen" }).click();
    await expect(section.getByTestId("screen-setup")).toBeVisible();
    await section.screenshot({ path: join(OUT_DIR, "screens-setup-1280.jpg"), type: "jpeg", quality: 85 });
  });

  // What a new tablet shows until a parent approves it, always with the same code.
  test("design screens pair", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "captured once, in chromium-desktop");
    const json = { data: { code: "K7P2QF", secret: "demo", expiresAt: new Date(Date.now() + 600_000).toISOString() }, error: null };
    await page.route("**/api/devices/requests", (route) => route.fulfill({ status: 201, json }));
    await page.route("**/api/devices/requests/claim", (route) => route.fulfill({ json: { data: { status: "waiting" }, error: null } }));
    await page.setViewportSize({ width: 768, height: 760 });
    await page.goto("/pair");
    await expect(page.getByText("K7P-2QF")).toBeVisible();
    await page.screenshot({ path: join(OUT_DIR, "pair-768.jpg"), type: "jpeg", quality: 85 });
  });

  // Settings > Appearance with a theme picked but not saved, so the other captures keep the default.
  test("design screens appearance", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "captured once, in chromium-desktop");
    await page.goto("/settings");
    const section = page.locator("#appearance");
    await section.getByRole("button", { name: "Harbor" }).click();
    await section.getByLabel("Light or dark").click();
    await page.getByRole("option", { name: "Match each device" }).click();
    await expect(section.getByTestId("theme-preview-dark")).toBeVisible();
    await section.screenshot({ path: join(OUT_DIR, "appearance-1280.jpg"), type: "jpeg", quality: 85 });
  });

  // The dashboard while it is being arranged. Nothing is saved.
  test("design screens dashboard editing", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "captured once, in chromium-desktop");
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Edit widgets", exact: true }).click();
    await page.getByRole("button", { name: "Start from", exact: true }).click();
    await page.getByRole("menuitem", { name: "Family board" }).click();
    await page.getByRole("group", { name: /^Clock, / }).click();
    await page.waitForTimeout(400); // widgets slide into place
    await page.screenshot({ path: join(OUT_DIR, "dashboard-editing-1280.jpg"), type: "jpeg", quality: 85 });
  });

  // Settings > AI assistants once one is connected and has done something.
  test("design screens assistants", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "captured once, in chromium-desktop");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const people = (await (await page.request.get("/api/users")).json()).data as { familyMember: { id: string } | null }[];
    const created = await page.request.post("/api/mcp-connections", {
      data: {
        name: "Claude on the laptop",
        memberId: people.find((user) => user.familyMember)!.familyMember!.id,
        permissions: ["calendar:read", "meals:write", "recipes:write", "lists:write", "tasks:write", "chores:read"],
      },
    });
    expect(created.status()).toBe(201);
    const { connection, secret } = (await created.json()).data;
    let listId: string | undefined;
    try {
      const list = await callTool(page.request, secret, "create_list", { name: "Birthday party" });
      listId = list.id;
      await callTool(page.request, secret, "add_list_items", { listId: list.id, items: ["Balloons", "Candles", "Paper plates"] });
      const { items } = (await callTool(page.request, secret, "get_lists")).find((other: { id: string }) => other.id === list.id);
      await callTool(page.request, secret, "check_list_item", { listId: list.id, itemId: items[0].id, checked: true });

      for (const { width, height } of VIEWPORTS) {
        await page.setViewportSize({ width, height });
        await page.goto("/settings#assistants");
        await page.reload(); // so the browser scrolls to the section again at this size
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);
        await page.locator("#assistants").evaluate((element) => element.scrollIntoView({ behavior: "instant", block: "start" }));
        if (width >= 1024) await expect(page.locator('nav a[href="#assistants"]')).toHaveAttribute("aria-current", "location");
        await page.screenshot({ path: join(OUT_DIR, `assistants-${width}.jpg`), type: "jpeg", quality: 80 });
      }
    } finally {
      await page.request.delete(`/api/mcp-connections/${connection.id}`);
      if (listId) await page.request.delete(`/api/lists/${listId}`);
    }
  });
});
