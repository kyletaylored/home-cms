import { randomBytes, randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "./fixtures";
import { DEMO_USERNAME, DEMO_PASSWORD } from "../src/lib/db/demo-credentials";

/**
 * C8: a household_member can't reach admin settings or users, in the UI or through the API.
 *
 * Each test creates its own household_member through the admin API (unique username, throwaway password), logs in
 * as them via POST /api/auth/login, and removes the user (and the family member row POST /api/users creates for it)
 * in a `finally`, so the shared e2e database is left as it was.
 */

const EMPTY_STORAGE = { cookies: [], origins: [] };

type Tokens = { accessToken: string; refreshToken: string };
type Member = { id: string; username: string; password: string; tokens: Tokens };

async function loginTokens(request: APIRequestContext, username: string, password: string): Promise<Tokens> {
  const res = await request.post("/api/auth/login", { data: { username, password } });
  expect(res.status(), `login as ${username}`).toBe(200);
  const body = (await res.json()) as { data: Tokens | null };
  expect(body.data?.accessToken, "login returned an access token").toBeTruthy();
  expect(body.data?.refreshToken, "login returned a refresh token").toBeTruthy();
  return body.data as Tokens;
}

function bearer(tokens: Tokens) {
  return { authorization: `Bearer ${tokens.accessToken}` };
}

/** The same cookie shape e2e/global-setup.ts writes, so the browser sends the session like a real login. */
function sessionCookies(baseURL: string, tokens: Tokens) {
  const domain = new URL(baseURL).hostname;
  const now = Math.floor(Date.now() / 1000);
  return [
    { name: "accessToken", value: tokens.accessToken, domain, path: "/", expires: now + 60 * 60, httpOnly: true, secure: false, sameSite: "Lax" as const },
    { name: "refreshToken", value: tokens.refreshToken, domain, path: "/", expires: now + 60 * 60 * 24, httpOnly: true, secure: false, sameSite: "Lax" as const },
  ];
}

async function createHouseholdMember(request: APIRequestContext, admin: Tokens): Promise<Member> {
  const suffix = randomUUID();
  const username = `roles-e2e-${suffix}`;
  // Throwaway: generated per test, never logged, never reused.
  const password = randomBytes(18).toString("base64url");
  const res = await request.post("/api/users", {
    headers: bearer(admin),
    data: { name: `Roles E2E ${suffix.slice(0, 8)}`, username, password, role: "household_member" },
  });
  expect(res.status(), "admin creates a household_member").toBe(201);
  const id = ((await res.json()) as { data: { id: string } }).data.id;
  const tokens = await loginTokens(request, username, password);
  return { id, username, password, tokens };
}

async function removeUser(request: APIRequestContext, admin: Tokens, id: string) {
  // POST /api/users also creates a family member for the new login. DELETE /api/users only unlinks it, and
  // someone who has a login can't be removed, so delete the user first, then that row.
  const list = await request.get("/api/users", { headers: bearer(admin) });
  const rows = ((await list.json()) as { data: { id: string; familyMember: { id: string } | null }[] }).data;
  const memberId = rows.find((row) => row.id === id)?.familyMember?.id;
  const removed = await request.delete(`/api/users/${id}`, { headers: bearer(admin) });
  expect(removed.status(), "admin removes the test user").toBe(200);
  if (memberId) {
    const removedMember = await request.delete(`/api/family-members/${memberId}`, { headers: bearer(admin) });
    expect(removedMember.status(), "admin removes the test family member").toBe(200);
  }
}

/** Creates a household_member, runs `fn`, and always removes the user afterwards. */
async function withHouseholdMember(request: APIRequestContext, fn: (member: Member, admin: Tokens) => Promise<void>) {
  const admin = await loginTokens(request, DEMO_USERNAME, DEMO_PASSWORD);
  const member = await createHouseholdMember(request, admin);
  try {
    await fn(member, admin);
  } finally {
    await removeUser(request, admin, member.id);
  }
}

test.describe("household_member cannot reach admin pages", () => {
  // Fresh browser context with no admin session; the household_member's cookies are added per test.
  test.use({ storageState: EMPTY_STORAGE });

  // Not tagged @obscura: on Obscura the redirect from the (app) layout's requireUser does not run, so /settings
  // stays on its URL. Chromium follows it.
  test("/settings and /users redirect a household_member to /planner", async ({ page, context, request, baseURL }) => {
    await withHouseholdMember(request, async (member) => {
      await context.addCookies(sessionCookies(baseURL!, member.tokens));

      await page.goto("/settings");
      await page.waitForLoadState("networkidle");
      expect(new URL(page.url()).pathname, "/settings redirect target").toBe("/planner");
      await expect(page.getByRole("heading", { name: "Settings", exact: true })).toHaveCount(0);

      await page.goto("/users");
      await page.waitForLoadState("networkidle");
      expect(new URL(page.url()).pathname, "/users redirect target").toBe("/planner");
      await expect(page.getByRole("heading", { name: "Users", exact: true })).toHaveCount(0);
    });
  });

  test("the nav does not link to Settings for a household_member @obscura", async ({ page, context, request, baseURL }) => {
    await withHouseholdMember(request, async (member) => {
      await context.addCookies(sessionCookies(baseURL!, member.tokens));
      await page.goto("/planner");
      await page.waitForLoadState("networkidle");
      // Finding 16: the nav used to link to /settings for everyone.
      await expect(page.locator('a[href="/settings"]')).toHaveCount(0);
    });
  });

  // Not tagged @obscura: Obscura does not hydrate the page, so the menu never opens there.
  test("the calendar hides Export .ics and the export API returns 403 for a household_member", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    await withHouseholdMember(request, async (member) => {
      await context.addCookies(sessionCookies(baseURL!, member.tokens));
      await page.goto("/calendar");
      await page.waitForLoadState("networkidle");
      // The toolbar has rendered, so a missing link means canExport=false, not a page that hasn't loaded yet.
      await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "More calendar actions" }).click();
      await expect(page.getByRole("menuitem", { name: "Digitize a flyer/email" })).toBeVisible();
      await expect(page.getByRole("menuitem", { name: "Export .ics", exact: true })).toHaveCount(0);

      const res = await request.get("/api/calendar-events/export", { headers: bearer(member.tokens) });
      expect(res.status()).toBe(403);
      const body = (await res.json()) as { data: unknown; error: { code: string } };
      expect(body.data).toBeNull();
      expect(body.error.code).toBe("FORBIDDEN");
    });
  });

  test("admin API endpoints return the 403 envelope for a household_member @obscura", async ({ request, baseURL }) => {
    await withHouseholdMember(request, async (member, admin) => {
      const headers = bearer(member.tokens);
      // Each request is one an admin can make. The role check runs before body parsing, so an empty body still
      // gets 403 and not 400. A 400 would mean the request got past requireRole.
      const attempts: { method: string; path: string; data?: object }[] = [
        { method: "GET", path: "/api/settings" },
        { method: "PATCH", path: "/api/settings", data: {} },
        { method: "PUT", path: "/api/settings/active-provider", data: {} },
        { method: "GET", path: "/api/users" },
        { method: "POST", path: "/api/users", data: {} },
        { method: "PATCH", path: `/api/users/${member.id}`, data: { role: "admin" } },
        { method: "DELETE", path: `/api/users/${member.id}` },
      ];
      for (const attempt of attempts) {
        const res = await request.fetch(attempt.path, { method: attempt.method, headers, data: attempt.data });
        const label = `${attempt.method} ${attempt.path}`;
        expect(res.status(), label).toBe(403);
        const body = (await res.json()) as { data: unknown; error: { code: string; message: string } };
        expect(body.data, `${label} data`).toBeNull();
        expect(body.error.code, `${label} error code`).toBe("FORBIDDEN");
      }

      // The escalation attempt (PATCH role=admin) and the delete must not have changed anything.
      const list = await request.get("/api/users", { headers: bearer(admin) });
      const row = ((await list.json()) as { data: { id: string; role: string }[] }).data.find((u) => u.id === member.id);
      expect(row?.role, "role after escalation attempt").toBe("household_member");
    });
  });

  test("admin API rejects an unauthenticated request with 401 @obscura", async ({ playwright, baseURL }) => {
    // A fresh request context has no cookies, so this hits requireAuth with no token at all.
    const anonymous = await playwright.request.newContext({ baseURL });
    try {
      const res = await anonymous.get("/api/users");
      expect(res.status()).toBe(401);
      const body = (await res.json()) as { data: unknown; error: { code: string } };
      expect(body.data).toBeNull();
      expect(body.error.code).toBe("UNAUTHORIZED");
    } finally {
      await anonymous.dispose();
    }
  });
});

test.describe("a child's login", () => {
  test("is set up on the Family page and opens only what a child may use", async ({ page, browser, request, baseURL }) => {
    test.setTimeout(90_000);
    const admin = await loginTokens(request, DEMO_USERNAME, DEMO_PASSWORD);
    const suffix = randomUUID().slice(0, 8);
    const name = `Robin ${suffix}`;
    const username = `child-e2e-${suffix}`;
    const password = randomBytes(18).toString("base64url");
    const item = `Shampoo ${suffix}`;

    const list = await request.post("/api/lists", { headers: bearer(admin), data: { name: `Holiday ${suffix}` } });
    const listId = ((await list.json()) as { data: { id: string } }).data.id;

    const getUser = async () => {
      const res = await request.get("/api/users", { headers: bearer(admin) });
      return ((await res.json()) as { data: { id: string; username: string; role: string }[] }).data.find(
        (user) => user.username === username,
      );
    };

    try {
      await page.goto("/family");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Add family member" }).click();
      await page.getByLabel("Name").fill(name);
      await page.getByRole("switch", { name: /^Kid/ }).click();
      await page.getByRole("switch", { name: /^Give them a login/ }).click();
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page.getByRole("heading", { name: `Give ${name} a login` })).toBeVisible();
      await expect(page.getByRole("combobox")).toHaveText("Child");
      await page.getByLabel("Username").fill(username);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Create login" }).click();
      await expect(page.getByRole("heading", { name: `Give ${name} a login` })).toHaveCount(0);
      expect((await getUser())?.role).toBe("child");

      const tokens = await loginTokens(request, username, password);
      const context = await browser.newContext({ storageState: EMPTY_STORAGE, viewport: page.viewportSize(), baseURL });
      try {
        await context.addCookies(sessionCookies(baseURL!, tokens));
        const kid = await context.newPage();

        for (const path of ["/planner", "/family", "/settings", "/users", "/profile", "/recipes/new"]) {
          await kid.goto(path);
          await expect(kid, `${path} sends a child Home`).toHaveURL(/\/dashboard$/);
        }
        await expect(kid.locator('a[href="/planner"], a[href="/family"], a[href="/settings"], a[href="/profile"]')).toHaveCount(0);

        await kid.goto("/lists");
        await kid.waitForLoadState("networkidle");
        await expect(kid.getByRole("button", { name: "New list" })).toHaveCount(0);
        const card = kid.getByTestId("list-card").filter({ hasText: `Holiday ${suffix}` });
        await card.getByPlaceholder("Add item").fill(item);
        await card.getByRole("button", { name: "Add", exact: true }).click();
        await expect(kid.getByText(item)).toBeVisible();
        // Theirs to remove, and nobody else's.
        await expect(kid.getByRole("button", { name: /^Remove / })).toHaveCount(1);
        await kid.getByRole("button", { name: `Remove ${item}` }).click();
        await expect(kid.getByText(item)).toHaveCount(0);

        await kid.goto("/rewards");
        await expect(kid.getByRole("button", { name: new RegExp(`${name}`) })).toHaveAttribute("aria-pressed", "true");
        await expect(kid.getByRole("link", { name: /Manage rewards/ })).toHaveCount(0);
      } finally {
        await context.close();
      }

      await page.goto("/users");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: `Sign ${name} out everywhere` }).click();
      await page.getByRole("button", { name: "Sign out", exact: true }).click();
      await expect(page.getByText(`${name} is signed out everywhere`, { exact: true })).toBeVisible();
      const refreshed = await request.post("/api/auth/refresh", { data: { refreshToken: tokens.refreshToken } });
      expect(refreshed.status(), "the old session can't be renewed").toBe(401);
      const old = await request.get("/api/lists", { headers: bearer(tokens) });
      expect(old.status(), "the old session ends at once").toBe(401);
    } finally {
      await request.delete(`/api/lists/${listId}`, { headers: bearer(admin) });
      const user = await getUser();
      if (user) await removeUser(request, admin, user.id);
      else {
        const members = await request.get("/api/family-members", { headers: bearer(admin) });
        const rows = ((await members.json()) as { data: { id: string; name: string }[] }).data;
        const member = rows.find((row) => row.name === name);
        if (member) await request.delete(`/api/family-members/${member.id}`, { headers: bearer(admin) });
      }
    }
  });
});
