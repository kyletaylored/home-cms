import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "@/lib/auth/jwt";
import { createPasswordResetToken } from "@/lib/auth/password-reset";
import { BACKUP_JOB_ID } from "@/lib/backups/backup";
import { db } from "@/lib/db/client";
import * as t from "@/lib/db/schema";
import { ASSISTANT_PERMISSIONS, STARTER_PACKS } from "@home-cms/shared";
import { DEMO_PASSWORD, DEMO_USERNAME } from "@/lib/db/demo-credentials";
import { registry } from "./common";
import { specOperations } from "./contract";
import { generateOpenApiDocument } from "./registry";
import { responseProblems } from "./response-contract";

// Every handler here answers a real request against the demo household, and the answer is held against the spec:
// a missing or wrong field, a field the spec doesn't mention, and an undocumented status all fail.

// The seed refuses any database that isn't the demo's. This one is a new file in the temp folder (src/test/setup.ts).
vi.mock("@/lib/db/demo-guard-env", () => ({}));

const here = dirname(fileURLToPath(import.meta.url));
const apiDir = join(here, "../src/app/api");

interface Call {
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
  /** The documented status this call has to answer with. */
  status?: number;
}

const pin = "2468";
const called = new Set<string>();
let token = "";

/** Runs an operation's handler, as `call("get", "/recipes/{id}", { params: { id } })`, and checks its answer. */
async function call(method: string, path: string, { params = {}, query, body, status = 200 }: Call = {}) {
  const folder = path.replace(/\{(\w+)\}/g, "[$1]");
  const url = path.replace(/\{(\w+)\}/g, (_, name: string) => params[name]!);
  const handlers = await import(/* @vite-ignore */ join(apiDir, folder, "route.ts"));
  const response: Response = await handlers[method.toUpperCase()](
    new NextRequest(`http://localhost/api${url}?${new URLSearchParams(query)}`, {
      method: method.toUpperCase(),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(params) },
  );
  const answer = await response.json();
  called.add(`${method.toUpperCase()} ${path}`);
  const problems = responseProblems(method, path, response.status, answer);
  expect({ status: response.status, problems }, `${method} ${path} ${JSON.stringify(answer.error)}`).toEqual({ status, problems: [] });
  return answer.data;
}

/** Only what a new recipe needs. */
const newRecipe = {
  name: "Toast",
  description: null,
  instructions: null,
  servings: 2,
  prepMinutes: 5,
  cookMinutes: null,
  complexity: 1,
  kidFriendly: 1,
  cuisine: null,
  foodGroups: ["grain"],
  tags: [],
  source: "manual",
};

const first = async <T extends { id: string }>(rows: Promise<T[]>) => (await rows)[0]!.id;
let ids: Record<"recipe" | "plan" | "kid" | "chore" | "reward" | "event" | "task" | "list", string>;
let weekStart = "";
const today = new Date().toISOString().slice(0, 10);

beforeAll(async () => {
  vi.stubEnv("ENCRYPTION_KEY", "0123456789abcdef".repeat(4));
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("no network in tests"))));
  vi.spyOn(console, "log").mockImplementation(() => {});
  const { seedDemo } = await import("@/lib/db/seed-demo");
  await seedDemo();
  const demo = (await db.query.users.findFirst({ where: eq(t.users.username, DEMO_USERNAME) }))!;
  token = await signAccessToken(demo.id);
  const plan = (await db.query.mealPlans.findFirst())!;
  weekStart = plan.weekStart;
  const list = await call("post", "/lists", { body: { name: "Groceries" }, status: 201 });
  await call("post", "/lists/{id}/items", { params: { id: list.id }, body: { label: "Milk" }, status: 201 });
  ids = {
    recipe: await first(db.select().from(t.recipes)),
    plan: plan.id,
    kid: await first(db.select().from(t.familyMembers).where(eq(t.familyMembers.isKid, 1))),
    chore: await first(db.select().from(t.chores)),
    reward: await first(db.select().from(t.rewards)),
    event: await first(db.select().from(t.calendarEvents)),
    task: await first(db.select().from(t.tasks)),
    list: list.id,
  };
});


const READS: [string, (() => Call)?][] = [
  ["/auth/me"], ["/users"], ["/family-members"], ["/recipes"], ["/ingredient-groups"], ["/catalog"], ["/chores"],
  ["/chores/board"], ["/rewards"], ["/calendar-events"], ["/calendar/sync-status"], ["/calendar/view-preference"],
  ["/tasks"], ["/health"], ["/household"], ["/lists"], ["/polls"], ["/photos"], ["/idle-screen"], ["/settings"], ["/settings/active-provider"],
  ["/settings/nav-orientation"], ["/settings/google-oauth"], ["/settings/smtp"], ["/dashboard/layout"],
  ["/dashboard/weather"], ["/notifications"], ["/jobs"], ["/backups"], ["/updates"], ["/devices"],
  ["/mcp-connections"], ["/assistant-actions"],
  ["/family-members/{id}/avoidances", () => ({ params: { id: ids.kid } })],
  ["/family-members/{id}/balance", () => ({ params: { id: ids.kid } })],
  ["/recipes/{id}", () => ({ params: { id: ids.recipe } })],
  ["/recipes/{id}/ratings", () => ({ params: { id: ids.recipe } })],
  ["/kids-picks", () => ({ query: { week_start: weekStart } })],
  ["/meal-plans", () => ({ query: { week_start: weekStart } })],
  ["/shopping-list", () => ({ query: { week_start: weekStart } })],
  ["/chores/{id}", () => ({ params: { id: ids.chore } })],
  ["/chores/{id}/assignments", () => ({ params: { id: ids.chore } })],
  ["/rewards/{id}", () => ({ params: { id: ids.reward } })],
  ["/calendar-events/{id}", () => ({ params: { id: ids.event } })],
  ["/calendar/unified", () => ({ query: { start: weekStart, end: weekStart } })],
  ["/tasks/{id}", () => ({ params: { id: ids.task } })],
  ["/lists/{id}", () => ({ params: { id: ids.list } })],
];

/** What no test here calls, and why. */
const NOT_CALLED = [
  // Not JSON
  "GET /backups/{filename}/download",
  "GET /calendar-events/export",
  "GET /google-auth/{nextauth}",
  "POST /google-auth/{nextauth}",
  "GET /meal-plans/{planId}/export",
  "GET /photos/{id}/image",
  "GET /uploads/avatars/{filename}",
  "GET /uploads/members/{filename}",
  "GET /uploads/recipes/{filename}",
  "POST /mcp",
  // Send a file
  "POST /family-members/{id}/avatar",
  "POST /profile/avatar",
  "POST /photos",
  "POST /recipes/{id}/image",
  // Ask Google, Pexels, an AI provider, a mail server or another website
  "GET /calendar/list",
  "POST /calendar/sync",
  "GET /images/search",
  "POST /recipes/images/bulk-fetch",
  "POST /recipes/import-url",
  "POST /recipes/import-url/ai",
  "POST /ai/generate",
  "POST /ai/digitize-event",
  "POST /settings/smtp/test",
  // Reads Next's own cookies, which only exist inside its server
  "POST /auth/logout-web",
  // Deletes everything
  "POST /settings/factory-reset",
];

describe("answers match the spec", () => {
  it("gives each operation its own id", () => {
    const operationIds = registry.definitions.flatMap((d) => (d.type === "route" ? [d.route.operationId] : []));
    expect(operationIds).toContain("getFamilyMembersByIdBalance");
    expect(new Set(operationIds).size).toBe(operationIds.length);
  });

  it.each(READS)("GET %s", async (path, options) => {
    await call("get", path, options?.());
  });


  it("photos", async () => {
    const id = "photo";
    await db.insert(t.photos).values({ id, fileName: "photo.jpg", createdAt: new Date().toISOString() });
    expect(await call("get", "/photos")).toHaveLength(1);
    await call("patch", "/photos/{id}", { params: { id }, body: { hidden: true } });
    await call("delete", "/photos/{id}", { params: { id } });
    await call("delete", "/photos/{id}", { params: { id }, status: 404 });
  });

  it("signing in, the PIN and accounts", async () => {
    const session = await call("post", "/auth/login", { body: { username: DEMO_USERNAME, password: DEMO_PASSWORD } });
    const renewed = await call("post", "/auth/refresh", { body: { refreshToken: session.refreshToken } });
    await call("post", "/auth/logout", { body: { refreshToken: renewed.refreshToken } });
    await call("post", "/auth/login", { body: { username: DEMO_USERNAME, password: "wrong" }, status: 401 });
    await call("post", "/auth/forgot-password", { body: { identifier: "nobody" } });
    await call("patch", "/auth/me", { body: { name: "Parent" } });
    await call("post", "/settings/kids-pin", { body: { pin } });
    await call("post", "/auth/verify-pin", { body: { pin } });
    await call("post", "/auth/verify-pin", { body: { pin: "0000" } });

    const user = await call("post", "/users", {
      body: { name: "Sam", username: "sam", password: "a-long-password", role: "household_member" },
      status: 201,
    });
    await call("patch", "/users/{id}", { params: { id: user.id }, body: { role: "family_manager" } });
    await call("post", "/users/{id}/sign-out", { params: { id: user.id } });
    await call("post", "/auth/reset-password", {
      body: { token: await createPasswordResetToken(user.id), newPassword: "another-password" },
    });
    await call("delete", "/users/{id}", { params: { id: user.id } });
    await call("delete", "/users/{id}", { params: { id: user.id }, status: 404 });
  });

  it("family members and avoidances", async () => {
    const member = await call("post", "/family-members", { body: { name: "Robin", isKid: 1, birthday: "04-09", rewardPreference: "currency" }, status: 201 });
    expect(member).toMatchObject({ birthday: "04-09", rewardPreference: "currency" });
    const params = { id: member.id };
    await call("patch", "/family-members/{id}", { params, body: { name: "Robin R" } });
    const avoidance = await call("post", "/family-members/{id}/avoidances", {
      params,
      body: { avoidanceValue: "olives", severity: "dislike" },
      status: 201,
    });
    await call("patch", "/family-members/{id}/avoidances/{avoidanceId}", {
      params: { ...params, avoidanceId: avoidance.id },
      body: { severity: "avoid" },
    });
    const catalogId = await first(db.select().from(t.ingredientCatalog));
    await call("post", "/family-members/{id}/avoidances/bulk", {
      params,
      body: { items: [{ catalogId }] },
      status: 201,
    });
    await call("delete", "/family-members/{id}/avoidances/{avoidanceId}", { params: { ...params, avoidanceId: avoidance.id } });
    await call("post", "/family-members/{id}/payout", {
      params,
      body: { memberId: member.id, currency: "points", amount: 100, pin },
      status: 201,
    });
    await call("post", "/rewards/{id}/redeem", { params: { id: ids.reward }, body: { memberId: member.id, pin }, status: 201 });
    await call("get", "/family-members/{id}/balance", { params });
    await call("delete", "/family-members/{id}/avatar", { params });
    await call("delete", "/profile/avatar");
    await call("delete", "/family-members/{id}", { params });
  });

  it("recipes, ratings and kids' picks", async () => {
    const catalogId = await first(db.select().from(t.ingredientCatalog));
    const recipe = await call("post", "/recipes", { body: { ...newRecipe, ingredients: [{ catalogId, quantity: "2 slices" }] }, status: 201 });
    const params = { id: recipe.id };
    await call("patch", "/recipes/{id}", { params, body: { name: "Copied" } });
    await call("post", "/recipes/{id}/ratings", {
      params,
      body: { rating: 4, ratedBy: "Kid 1", ratedByMemberId: ids.kid },
      status: 201,
    });
    await call("get", "/recipes/{id}/ratings", { params });
    const pick = { recipeId: recipe.id, memberId: ids.kid, weekStart };
    const { id } = await call("post", "/kids-picks", { body: pick, status: 201 });
    await call("post", "/kids-picks", { body: pick });
    await call("get", "/kids-picks", { query: { week_start: weekStart } });
    await call("delete", "/kids-picks/{id}", { params: { id } });
    await call("delete", "/recipes/{id}", { params });
    await call("get", "/recipes/{id}", { params, status: 404 });
    await call("post", "/catalog", { body: { name: "Dragon fruit", category: "fresh" }, status: 201 });
  });

  it("the meal plan and shopping list", async () => {
    const params = { planId: ids.plan };
    const entry = await call("post", "/meal-plans/{planId}/entries", {
      params,
      body: { dayOfWeek: 6, mealSlot: "lunch", entryKind: "recipe", recipeId: ids.recipe },
      status: 201,
    });
    await call("patch", "/meal-plans/{planId}/entries/{id}", { params: { ...params, id: entry.id }, body: { dayOfWeek: 1 } });
    await call("delete", "/meal-plans/{planId}/entries/{id}", { params: { ...params, id: entry.id } });
    const { catalogId } = (await db.select().from(t.ingredients))[0]!;
    await call("put", "/shopping-list/checks", { body: { weekStart, catalogId, checked: true } });
    await call("patch", "/meal-plans/{planId}", { params, body: { notes: "Busy week" } });
    await call("post", "/meal-plans/{planId}/autofill", { params, body: { overwriteExisting: false } });
    await call("get", "/meal-plans", { query: { week_start: weekStart } });
  });

  it("chores and rewards", async () => {
    const chore = await call("post", "/chores", { body: { name: "Water plants", pointsValue: 5 }, status: 201 });
    const params = { id: chore.id };
    await call("patch", "/chores/{id}", { params, body: { name: "Water the plants" } });
    const assignment = await call("post", "/chores/{id}/assignments", {
      params,
      body: { memberId: ids.kid, recurrence: "daily" },
      status: 201,
    });
    const assigned = { ...params, assignmentId: assignment.id };
    await call("patch", "/chores/{id}/assignments/{assignmentId}", { params: assigned, body: { recurrence: "once" } });
    await call("post", "/chores/{id}/skip-turn", { params });
    const done = await call("post", "/chores/{id}/complete", { params, body: { memberId: ids.kid }, status: 201 });
    await call("get", "/chores/board");
    await call("delete", "/chores/{id}/completions/{completionId}", { params: { ...params, completionId: done.id } });
    await call("delete", "/chores/{id}/assignments/{assignmentId}", { params: assigned });
    await call("delete", "/chores/{id}", { params });

    const reward = await call("post", "/rewards", { body: { name: "Sleepover", costType: "points", cost: 50 }, status: 201 });
    await call("patch", "/rewards/{id}", { params: { id: reward.id }, body: { cost: 40 } });
    await call("delete", "/rewards/{id}", { params: { id: reward.id } });
    await call("post", "/starter-packs", { body: { packs: [{ id: STARTER_PACKS[0]!.id }] }, status: 201 });
  });

  it("polls", async () => {
    const poll = await call("post", "/polls", { body: { question: "Dinner?", options: ["Pizza", "Pasta"], memberIds: [ids.kid] }, status: 201 });
    const params = { id: poll.id };
    const vote = { memberId: ids.kid, optionId: poll.options[0].id };
    await call("put", "/polls/{id}/vote", { params, body: vote });
    await call("post", "/polls/{id}/close", { params });
    await call("put", "/polls/{id}/vote", { params, body: vote, status: 409 });
    await call("delete", "/polls/{id}", { params });
  });

  it("the calendar, tasks and lists", async () => {
    const event = await call("post", "/calendar-events", {
      body: { title: "Picnic", startAt: `${today}T12:00`, endAt: `${today}T13:00` },
      status: 201,
    });
    await call("patch", "/calendar-events/{id}", { params: { id: event.id }, body: { title: "Long picnic" } });
    await call("delete", "/calendar-events/{id}", { params: { id: event.id } });
    await call("put", "/calendar/view-preference", { body: { defaultView: "week" } });

    const task = await call("post", "/tasks", { body: { title: "Buy stamps", dueAt: `${today}T18:00` }, status: 201 });
    await call("patch", "/tasks/{id}", { params: { id: task.id }, body: { title: "Buy more stamps" } });
    // A task that is due makes a notification when they are read.
    const me = await call("get", "/auth/me");
    const own = (await db.query.familyMembers.findFirst({ where: eq(t.familyMembers.userId, me.id) }))!;
    await db.update(t.tasks).set({ assignedMemberId: own.id, dueAt: "2020-01-01T09:00" }).where(eq(t.tasks.id, task.id));
    expect(await call("get", "/notifications")).toContainEqual(expect.objectContaining({ sourceType: "task", sourceId: task.id }));
    await call("delete", "/tasks/{id}", { params: { id: task.id } });

    const params = { id: ids.list };
    await call("patch", "/lists/{id}", { params, body: { name: "Shopping" } });
    const item = await call("post", "/lists/{id}/items", { params, body: { label: "Eggs" }, status: 201 });
    await call("patch", "/lists/{id}/items/{itemId}", { params: { ...params, itemId: item.id }, body: { checked: 1 } });
    await call("delete", "/lists/{id}/items/{itemId}", { params: { ...params, itemId: item.id } });
    await call("delete", "/lists/{id}", { params });
    const notifications = await call("get", "/notifications");
    await call("post", "/notifications/{id}/read", { params: { id: notifications[0].id } });
    await call("post", "/notifications/read-all");
    await call("get", "/notifications/preferences");
    await call("put", "/notifications/preferences", { body: { type: "task_due", enabled: false } });
  });

  it("settings, dashboard, kitchen screens and assistants", async () => {
    await call("patch", "/settings", { body: { household_name: "The Demo Family" } });
    await call("put", "/settings/nav-orientation", { body: { navOrientation: "auto" } });
    await call("patch", "/updates", { body: { enabled: false } });
    await call("patch", "/backups", { body: { enabled: false } });
    for (const provider of ["gemini", "openai", "anthropic", "pexels"]) {
      await call("post", `/settings/${provider}-key`, { body: { apiKey: "test" } });
      if (provider !== "pexels") await call("put", "/settings/active-provider", { body: { provider } });
      await call("delete", `/settings/${provider}-key`);
    }
    await call("put", "/settings/calendar-sync", { body: { enabled: false } });
    await call("post", "/settings/google-oauth", { body: { clientId: "id", clientSecret: "test" } });
    await call("delete", "/settings/google-oauth");
    await call("post", "/settings/smtp", {
      body: { host: "mail.example.com", port: 587, user: "me", password: "test", from: "me@example.com", secure: false },
    });
    await call("delete", "/settings/smtp");
    await call("post", "/backups/run");
    await call("get", "/backups");
    await call("post", "/updates/check");
    await call("post", "/jobs/{id}/run", { params: { id: BACKUP_JOB_ID } });
    await call("get", "/jobs");

    const saved = await call("put", "/dashboard/layout", { body: { widgets: [{ widgetDefinitionId: "clock", x: 0, y: 0, w: 1, h: 2 }] } });
    const widget = await call("post", "/dashboard/layout/widgets", { body: { widgetDefinitionId: "weather" }, status: 201 });
    await call("patch", "/dashboard/layout/widgets/{id}", { params: { id: widget.id }, body: { configJson: null } });
    await call("delete", "/dashboard/layout/widgets/{id}", { params: { id: widget.id } });
    await call("put", "/dashboard/layout/reorder", { body: { layout: [{ id: saved.widgets[0].id, x: 1, y: 0, w: 1, h: 2 }] } });

    const { code } = await call("post", "/devices", { body: { name: "Kitchen" }, status: 201 });
    const { device } = await call("post", "/devices/pair", { body: { code } });
    await call("get", "/devices");
    await call("delete", "/devices/{id}", { params: { id: device.id } });
    const asked = await call("post", "/devices/requests", { status: 201 });
    await call("get", "/devices/requests/{code}", { params: { code: asked.code } });
    await call("post", "/devices/requests/{code}/approve", { params: { code: asked.code }, body: { name: "Hall" }, status: 201 });
    await call("post", "/devices/requests/claim", { body: { secret: asked.secret } });

    const parent = (await db.query.familyMembers.findFirst({ where: eq(t.familyMembers.isKid, 0) }))!;
    const created = await call("post", "/mcp-connections", {
      body: { name: "Assistant", memberId: parent.id, permissions: [ASSISTANT_PERMISSIONS[0]] },
      status: 201,
    });
    const { connection } = created;
    await call("patch", "/mcp-connections/{id}", { params: { id: connection.id }, body: { name: "Helper" } });
    await call("get", "/mcp-connections");
    await db.insert(t.assistantActions).values({
      id: "action",
      connectionId: connection.id,
      connectionName: "Helper",
      memberId: parent.id,
      tool: "add_list_items",
      summary: "Added milk",
      createdAt: new Date().toISOString(),
    });
    await call("get", "/assistant-actions");
    await call("delete", "/mcp-connections/{id}", { params: { id: connection.id } });
  });

  it("leaves out only what is listed", () => {
    expect([...called, ...NOT_CALLED].sort()).toEqual(specOperations(generateOpenApiDocument()));
  });
});
