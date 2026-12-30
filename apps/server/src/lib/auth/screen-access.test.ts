import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

// What a paired kitchen screen may open and do, checked against the real routes and a real database.

const { db } = await import("@/lib/db/client");
const schema = await import("@/lib/db/schema");
const { setSetting } = await import("@/lib/db/settings");
const { proxy } = await import("@/proxy");
const { householdToday } = await import("@/lib/date-household");
const { authenticateDeviceToken, createPendingDevice, pairDevice, removeDevice } = await import("./devices");
const { generateRefreshToken, signAccessToken, storeRefreshToken } = await import("./jwt");
const { PAIR_LIMITS, resetPairLimiter } = await import("./pair-limit");
const { factoryResetFull } = await import("@/lib/db/factory-reset");
const { getDashboardData } = await import("@/lib/dashboard/getDashboardData");
const { POST: pair } = await import("@/app/api/devices/pair/route");
const { POST: addScreen } = await import("@/app/api/devices/route");
const { DELETE: removeScreen } = await import("@/app/api/devices/[id]/route");
const { POST: completeChore } = await import("@/app/api/chores/[id]/complete/route");
const { DELETE: undoChore } = await import("@/app/api/chores/[id]/completions/[completionId]/route");
const { PATCH: updateItem, DELETE: deleteItem } = await import("@/app/api/lists/[id]/items/[itemId]/route");
const { PATCH: updateTask, DELETE: deleteTask } = await import("@/app/api/tasks/[id]/route");
const { POST: redeem } = await import("@/app/api/rewards/[id]/redeem/route");

const APP_DIR = join(process.cwd(), "src", "app");

function filesUsing(name: string, file: string): string[] {
  return readdirSync(APP_DIR, { recursive: true, encoding: "utf8" })
    .filter((path) => path.split(sep).pop() === file)
    .filter((path) => new RegExp(`await ${name}\\(`).test(readFileSync(join(APP_DIR, path), "utf8")))
    .map((path) => relative(APP_DIR, join(APP_DIR, path)).split(sep).join("/"))
    .sort();
}

function call(path: string, method: string, options: { cookie?: string; body?: unknown; address?: string } = {}) {
  return new NextRequest(`http://localhost:3000/api${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...(options.address ? { "x-forwarded-for": options.address } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}
const props = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });

let screen: string;
let screenId: string;
const kidId = randomUUID();
const parentId = randomUUID();
const userId = randomUUID();
const choreId = randomUUID();
const listId = randomUUID();
const itemId = randomUUID();
const taskId = randomUUID();

beforeEach(async () => {
  resetPairLimiter();
  await factoryResetFull();
  await db.delete(schema.chores);
  await db.delete(schema.lists);
  await db.delete(schema.tasks);
  await db.insert(schema.users).values({
    id: userId,
    username: "parent",
    email: "parent@example.com",
    name: "Parent",
    role: "admin",
    passwordHash: "x",
  } as typeof schema.users.$inferInsert);
  await db.insert(schema.familyMembers).values([
    { id: kidId, name: "Kid", isKid: 1, avatarColor: "#2f6f4e" },
    { id: parentId, name: "Parent", isKid: 0, avatarColor: "#2f6f4e", userId },
  ]);
  await db.insert(schema.chores).values({ id: choreId, name: "Wipe table", pointsValue: 5 });
  await db.insert(schema.lists).values({ id: listId, name: "Packing" });
  await db.insert(schema.listItems).values({ id: itemId, listId, label: "Socks" });
  await db.insert(schema.tasks).values({ id: taskId, title: "Return books" });

  const created = createPendingDevice({ name: "Kitchen", addedByMemberId: parentId });
  screenId = created.device.id;
  screen = `deviceToken=${pairDevice({ code: created.code })!.deviceToken}`;
});

describe("what opens on a kitchen screen", () => {
  // Adding a line here gives every kitchen screen, and anyone standing at it, that page or route without a login.
  it("is only these pages", () => {
    expect(filesUsing("requireUserOrDevice", "page.tsx")).toEqual([
      "(app)/calendar/page.tsx",
      "(app)/chores/page.tsx",
      "(app)/dashboard/page.tsx",
      "(app)/lists/page.tsx",
      "(app)/polls/page.tsx",
      "(app)/recipes/[id]/page.tsx",
      "(app)/recipes/page.tsx",
      "(app)/rewards/page.tsx",
    ]);
  });

  it("is only these API routes", () => {
    expect(filesUsing("requireAuthOrDevice", "route.ts")).toEqual([
      "api/calendar/unified/route.ts",
      "api/chores/[id]/complete/route.ts",
      "api/chores/[id]/completions/[completionId]/route.ts",
      "api/idle-screen/route.ts",
      "api/lists/[id]/items/[itemId]/route.ts",
      "api/photos/[id]/image/route.ts",
      "api/polls/[id]/vote/route.ts",
      "api/rewards/[id]/redeem/route.ts",
      "api/tasks/[id]/route.ts",
    ]);
  });

  it("is no page without a sign-in check of its own", () => {
    const unchecked = readdirSync(join(APP_DIR, "(app)"), { recursive: true, encoding: "utf8" })
      .filter((path) => path.split(sep).pop() === "page.tsx")
      .filter((path) => !/await (requireUser|requireUserOrDevice)\(/.test(readFileSync(join(APP_DIR, "(app)", path), "utf8")));
    expect(unchecked).toEqual([]);
  });
});

describe("what a kitchen screen can do", () => {
  it("records a chore for the member it was ticked for, never for the screen or who added it", async () => {
    const res = await completeChore(
      call(`/chores/${choreId}/complete`, "POST", { cookie: screen, body: { memberId: kidId } }),
      props({ id: choreId }),
    );
    expect(res.status).toBe(201);
    const rows = await db.select().from(schema.choreCompletions);
    expect(rows.map((row) => row.completedByMemberId)).toEqual([kidId]);

    // A second tap, on a screen that hasn't caught up, doesn't pay twice.
    const again = await completeChore(
      call(`/chores/${choreId}/complete`, "POST", { cookie: screen, body: { memberId: kidId } }),
      props({ id: choreId }),
    );
    expect(again.status).toBe(403);
    expect(await db.select().from(schema.choreCompletions)).toHaveLength(1);

    const missing = await completeChore(
      call(`/chores/${choreId}/complete`, "POST", { cookie: screen, body: {} }),
      props({ id: choreId }),
    );
    expect(missing.status).toBe(400);
  });

  it("undoes a chore for a member without a login, and not for one who has a login", async () => {
    const undo = async (memberId: string | null) => {
      const id = randomUUID();
      await db.insert(schema.choreCompletions).values({
        id,
        choreId,
        completedByMemberId: memberId,
        completedOn: "2026-06-15",
        rewardType: "points",
        rewardAmount: 5,
      });
      const res = await undoChore(
        call(`/chores/${choreId}/completions/${id}`, "DELETE", { cookie: screen }),
        props({ id: choreId, completionId: id }),
      );
      return res.status;
    };
    expect(await undo(kidId)).toBe(200);
    expect(await undo(parentId)).toBe(403);
    expect(await undo(null)).toBe(403);
  });

  it("checks list items and tasks, and changes nothing else about them", async () => {
    const item = (body: unknown) =>
      updateItem(call(`/lists/${listId}/items/${itemId}`, "PATCH", { cookie: screen, body }), props({ id: listId, itemId }));
    expect((await item({ checked: 1 })).status).toBe(200);
    expect((await item({ label: "Shoes" })).status).toBe(403);
    expect((await item({ checked: 0, label: "Shoes" })).status).toBe(403);
    expect(await db.query.listItems.findFirst()).toMatchObject({ label: "Socks", checked: 1 });

    const task = (body: unknown) =>
      updateTask(call(`/tasks/${taskId}`, "PATCH", { cookie: screen, body }), props({ id: taskId }));
    expect((await task({ completedAt: "2026-06-15T10:00:00.000Z" })).status).toBe(200);
    expect((await task({ completedAt: null, title: "Changed" })).status).toBe(403);
    expect(await db.query.tasks.findFirst()).toMatchObject({ title: "Return books", completedAt: "2026-06-15T10:00:00.000Z" });

    const deletes = [
      await deleteItem(call(`/lists/${listId}/items/${itemId}`, "DELETE", { cookie: screen }), props({ id: listId, itemId })),
      await deleteTask(call(`/tasks/${taskId}`, "DELETE", { cookie: screen }), props({ id: taskId })),
    ];
    expect(deletes.map((res) => res.status)).toEqual([401, 401]);
  });

  it("needs the parent PIN for a reward", async () => {
    const res = await redeem(
      call("/rewards/any/redeem", "POST", { cookie: screen, body: { memberId: kidId, pin: "0000" } }),
      props({ id: "any" }),
    );
    expect(res.status).toBe(403);
  });

  it("can't add or remove screens", async () => {
    const res = [
      await addScreen(call("/devices", "POST", { cookie: screen, body: { name: "Another" } })),
      await removeScreen(call(`/devices/${screenId}`, "DELETE", { cookie: screen }), props({ id: screenId })),
    ];
    expect(res.map((r) => r.status)).toEqual([401, 401]);
  });

  it("stops at the next request after it is removed", async () => {
    await removeDevice(screenId);
    const res = await completeChore(
      call(`/chores/${choreId}/complete`, "POST", { cookie: screen, body: { memberId: kidId } }),
      props({ id: choreId }),
    );
    expect(res.status).toBe(401);
  });

  it("gets another year each time it opens a page, until it is removed", async () => {
    const open = (cookie: string) => proxy(new NextRequest("http://localhost:3000/dashboard", { headers: { cookie } }));
    const renewed = await open(`${screen}; kiosk_mode=1`);
    expect(renewed.cookies.get("deviceToken")).toMatchObject({
      value: screen.split("=")[1],
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: true,
    });
    expect(renewed.cookies.get("kiosk_mode")?.value).toBe("1");
    // Leaving kiosk mode isn't undone.
    expect((await open(screen)).cookies.get("kiosk_mode")).toBeUndefined();

    await removeDevice(screenId);
    expect((await open(screen)).cookies.get("deviceToken")).toBeUndefined();
  });

  it("has to be set up again after a year without use", async () => {
    const ago = new Date(Date.now() - 366 * 86_400_000).toISOString();
    await db.update(schema.devices).set({ lastSeenAt: ago }).where(eq(schema.devices.id, screenId));
    expect(await authenticateDeviceToken(screen.split("=")[1]!)).toBeNull();
  });

  it("can't lock the parent PIN for the household by changing its address", async () => {
    await setSetting(schema.SETTING_KEYS.KIDS_MODE_PIN_HASH, await bcrypt.hash("4321", 4));
    const guess = (pin: string, address: string) =>
      redeem(call("/rewards/any/redeem", "POST", { cookie: screen, address, body: { memberId: kidId, pin } }), props({ id: "any" }));
    const statuses: number[] = [];
    for (let i = 0; i < 30; i++) statuses.push((await guess("0000", `10.1.0.${i}`)).status);
    expect(statuses.at(-1)).toBe(429);
    // A parent's own device still gets an answer about the PIN: 404 is for the reward that doesn't exist.
    const cookie = `accessToken=${await signAccessToken(userId)}`;
    const parent = await redeem(
      call("/rewards/any/redeem", "POST", { cookie, address: "10.2.0.1", body: { memberId: kidId, pin: "4321" } }),
      props({ id: "any" }),
    );
    expect(parent.status).toBe(404);
  });

  it("gets no birthdays unless its Home shows them", async () => {
    await db.update(schema.familyMembers).set({ birthday: (await householdToday()).slice(5) }).where(eq(schema.familyMembers.id, kidId));
    expect((await getDashboardData({ screenOfMemberId: null })).birthdays).toEqual([]);
    expect((await getDashboardData({ userId })).birthdays).toHaveLength(1);
  });

  it("is forgotten by a full factory reset", async () => {
    createPendingDevice({ name: "Waiting", addedByMemberId: null });
    await factoryResetFull();
    expect(await db.select().from(schema.devices)).toEqual([]);
    expect(await db.select().from(schema.devicePairingCodes)).toEqual([]);
  });

  it("shows the Home widgets of the member who added it, or else the oldest layout", async () => {
    const layout = async (memberId: string, createdAt: string, widget: string) => {
      const id = randomUUID();
      await db.insert(schema.dashboardLayouts).values({ id, memberId, createdAt });
      await db.insert(schema.dashboardLayoutWidgets).values({ id: randomUUID(), layoutId: id, widgetDefinitionId: widget, sortOrder: 0 });
    };
    const [first, second] = ["test_first", "test_second"];
    for (const id of [first, second]) {
      await db.insert(schema.dashboardWidgetDefinitions).values({ id, label: id });
    }
    await layout(kidId, "2026-01-01 00:00:00", first);
    await layout(parentId, "2026-02-01 00:00:00", second);
    const shown = async (memberId: string | null) =>
      (await getDashboardData({ screenOfMemberId: memberId })).widgets.map((widget) => widget.widgetDefinitionId);
    expect(await shown(parentId)).toEqual([second]);
    expect(await shown(null)).toEqual([first]);
  });
});

describe("POST /api/devices/pair", () => {
  const add = () => createPendingDevice({ name: "New", addedByMemberId: null });

  it("sets httpOnly cookies and never returns the screen's token", async () => {
    const res = await pair(call("/devices/pair", "POST", { body: { code: add().code.toLowerCase() } }));
    expect(res.status).toBe(200);
    const token = res.cookies.get("deviceToken");
    expect(token).toMatchObject({ httpOnly: true, sameSite: "lax" });
    expect(res.cookies.get("kiosk_mode")).toMatchObject({ value: "1", httpOnly: true });
    expect(await res.text()).not.toContain(token!.value);
  });

  it("signs out whoever was signed in on the tablet", async () => {
    const refreshToken = generateRefreshToken();
    await storeRefreshToken(refreshToken, userId);
    const cookie = `accessToken=${await signAccessToken(userId)}; refreshToken=${refreshToken}`;
    const res = await pair(call("/devices/pair", "POST", { cookie, body: { token: add().linkToken } }));
    expect(res.status).toBe(200);
    expect(res.cookies.get("accessToken")?.value).toBe("");
    expect(res.cookies.get("refreshToken")?.value).toBe("");
    expect(await db.select().from(schema.refreshTokens).where(eq(schema.refreshTokens.token, refreshToken))).toEqual([]);
  });

  it("limits wrong codes per address, and still accepts links", async () => {
    const guess = (address: string, body: unknown = { code: "WRONG1" }) =>
      pair(call("/devices/pair", "POST", { address, body }));
    for (let i = 0; i < PAIR_LIMITS.perAddress; i++) expect((await guess("10.0.0.1")).status).toBe(401);

    const created = add();
    const locked = await guess("10.0.0.1", { code: created.code });
    expect(locked.status).toBe(429);
    expect(Number(locked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await locked.json()).error.code).toBe("RATE_LIMITED");
    expect((await guess("10.0.0.2")).status).toBe(401);
    expect((await guess("10.0.0.1", { token: created.linkToken })).status).toBe(200);
  });

  it("limits wrong codes for the whole server, because an address can be forged", async () => {
    for (let i = 0; i < PAIR_LIMITS.total; i++) {
      expect((await pair(call("/devices/pair", "POST", { address: `10.0.1.${i}`, body: { code: "WRONG1" } }))).status).toBe(401);
    }
    const res = await pair(call("/devices/pair", "POST", { address: "10.0.2.1", body: { code: add().code } }));
    expect(res.status).toBe(429);

    vi.useFakeTimers({ now: Date.now() + PAIR_LIMITS.windowMs + 1000, toFake: ["Date"] });
    try {
      expect((await pair(call("/devices/pair", "POST", { body: { code: add().code } }))).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });
});
