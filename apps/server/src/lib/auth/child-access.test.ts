import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

// What a child's login may do, checked against the real routes and a real database.

const { db } = await import("@/lib/db/client");
const schema = await import("@/lib/db/schema");
const { factoryResetFull } = await import("@/lib/db/factory-reset");
const { householdToday } = await import("@/lib/date-household");
const { childMayCall } = await import("./child-calls");
const { signAccessToken, storeRefreshToken } = await import("./jwt");
const { POST: completeChore } = await import("@/app/api/chores/[id]/complete/route");
const { DELETE: undoChore } = await import("@/app/api/chores/[id]/completions/[completionId]/route");
const { POST: addItem } = await import("@/app/api/lists/[id]/items/route");
const { PATCH: updateItem, DELETE: deleteItem } = await import("@/app/api/lists/[id]/items/[itemId]/route");
const { PATCH: updateTask, DELETE: deleteTask } = await import("@/app/api/tasks/[id]/route");
const { POST: redeem } = await import("@/app/api/rewards/[id]/redeem/route");
const { POST: pick } = await import("@/app/api/kids-picks/route");
const { DELETE: unpick } = await import("@/app/api/kids-picks/[id]/route");
const { GET: balance } = await import("@/app/api/family-members/[id]/balance/route");
const { PATCH: updateMe } = await import("@/app/api/auth/me/route");
const { GET: listUsers } = await import("@/app/api/users/route");
const { PATCH: updateUser } = await import("@/app/api/users/[id]/route");
const { POST: signOut } = await import("@/app/api/users/[id]/sign-out/route");

const { POST: markRead } = await import("@/app/api/notifications/[id]/read/route");
const { POST: createUser } = await import("@/app/api/users/route");
const { getDashboardData } = await import("@/lib/dashboard/getDashboardData");

const childUser = randomUUID();
const parentUser = randomUUID();
const childId = randomUUID();
const siblingId = randomUUID(); // no login
const parentId = randomUUID();
const ownChore = randomUUID();
const siblingChore = randomUUID();
const openChore = randomUUID();
const listId = randomUUID();
const parentItem = randomUUID();
const taskId = randomUUID();
let child: string;
let parent: string;

function call(path: string, method: string, token: string, body?: unknown) {
  return new NextRequest(`http://localhost:3000/api${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const props = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });
const complete = (id: string, body: unknown, token = child) =>
  completeChore(call(`/chores/${id}/complete`, "POST", token, body), props({ id }));

beforeEach(async () => {
  await factoryResetFull();
  await db.delete(schema.chores);
  await db.delete(schema.lists);
  await db.delete(schema.tasks);
  await db.insert(schema.users).values([
    { id: childUser, username: "kid", name: "Kid", role: "child", passwordHash: "x" },
    { id: parentUser, username: "parent", name: "Parent", role: "admin", passwordHash: "x" },
  ] as (typeof schema.users.$inferInsert)[]);
  await db.insert(schema.familyMembers).values([
    { id: childId, name: "Kid", isKid: 1, avatarColor: "#2f6f4e", userId: childUser },
    { id: siblingId, name: "Sibling", isKid: 1, avatarColor: "#2f6f4e" },
    { id: parentId, name: "Parent", isKid: 0, avatarColor: "#2f6f4e", userId: parentUser },
  ]);
  await db.insert(schema.chores).values([
    { id: ownChore, name: "Make bed", pointsValue: 5 },
    { id: siblingChore, name: "Feed cat", pointsValue: 5 },
    { id: openChore, name: "Wipe table", pointsValue: 5 },
  ]);
  await db.insert(schema.choreAssignments).values([
    { id: randomUUID(), choreId: ownChore, memberId: childId, recurrence: "daily" },
    { id: randomUUID(), choreId: siblingChore, memberId: siblingId, recurrence: "daily" },
  ] as (typeof schema.choreAssignments.$inferInsert)[]);
  await db.insert(schema.lists).values({ id: listId, name: "Packing" });
  await db.insert(schema.listItems).values({ id: parentItem, listId, label: "Socks", addedByMemberId: parentId });
  await db.insert(schema.tasks).values({ id: taskId, title: "Return books" });
  child = await signAccessToken(childUser);
  parent = await signAccessToken(parentUser);
});

describe("the calls a child's login may make", () => {
  // Every route file and method in the app, so a new route shows up here if a pattern lets a child in.
  it("are only these", () => {
    const api = join(process.cwd(), "src", "app", "api");
    const allowed = readdirSync(api, { recursive: true, encoding: "utf8" })
      .filter((path) => path.split(sep).pop() === "route.ts")
      .flatMap((path) => {
        const route = `/api/${path.split(sep).slice(0, -1).join("/")}`;
        const methods = readFileSync(join(api, path), "utf8").matchAll(/export async function (GET|POST|PATCH|PUT|DELETE)\b/g);
        return [...methods].filter(([, method]) => childMayCall(method!, route)).map(([, method]) => `${method} ${route}`);
      })
      .sort();
    expect(allowed).toEqual(
      [
        "GET /api/auth/me",
        "POST /api/auth/verify-pin",
        "GET /api/household",
        "GET /api/family-members",
        "GET /api/family-members/[id]/balance",
        "GET /api/calendar/unified",
        "GET /api/polls",
        "GET /api/recipes",
        "GET /api/recipes/[id]",
        "GET /api/kids-picks",
        "POST /api/kids-picks",
        "DELETE /api/kids-picks/[id]",
        "GET /api/chores/board",
        "POST /api/chores/[id]/complete",
        "DELETE /api/chores/[id]/completions/[completionId]",
        "GET /api/rewards",
        "POST /api/rewards/[id]/redeem",
        "PUT /api/polls/[id]/vote",
        "GET /api/idle-screen",
        "GET /api/photos/[id]/image",
        "GET /api/lists",
        "GET /api/lists/[id]",
        "POST /api/lists/[id]/items",
        "PATCH /api/lists/[id]/items/[itemId]",
        "DELETE /api/lists/[id]/items/[itemId]",
        "PATCH /api/tasks/[id]",
        "GET /api/notifications",
        "POST /api/notifications/read-all",
        "POST /api/notifications/[id]/read",
      ].sort(),
    );
  });

  it("leave out everything else, with a 403", async () => {
    const refused = [
      await updateMe(call("/auth/me", "PATCH", child, { name: "Boss" })),
      await listUsers(call("/users", "GET", child)),
      await deleteTask(call(`/tasks/${taskId}`, "DELETE", child), props({ id: taskId })),
      await signOut(call(`/users/${parentUser}/sign-out`, "POST", child), props({ id: parentUser })),
    ];
    expect(refused.map((res) => res.status)).toEqual([403, 403, 403, 403]);
    expect((await refused[0]!.json()).error.code).toBe("FORBIDDEN");
  });
});

describe("chores", () => {
  it("counts their own and open ones once, today, whatever date they send", async () => {
    expect((await complete(ownChore, { memberId: childId, completedOn: "2020-01-01" })).status).toBe(201);
    expect((await complete(ownChore, { memberId: childId, completedOn: "2020-01-02" })).status).toBe(403);
    const double = await Promise.all([0, 1].map(() => complete(openChore, { memberId: childId })));
    expect(double.map((res) => res.status).sort()).toEqual([201, 403]);
    const rows = await db.select().from(schema.choreCompletions);
    expect(rows.map((row) => row.completedOn)).toEqual([await householdToday(), await householdToday()]);
  });

  it("refuses someone else's chore, and their own for someone else", async () => {
    expect((await complete(siblingChore, { memberId: childId })).status).toBe(403);
    expect((await complete(siblingChore, { memberId: siblingId })).status).toBe(403);
    expect((await complete(openChore, { memberId: siblingId })).status).toBe(403);
    expect(await db.select().from(schema.choreCompletions)).toEqual([]);
    // A parent still can.
    expect((await complete(siblingChore, { memberId: siblingId }, parent)).status).toBe(201);
  });

  it("undoes only their own", async () => {
    const undo = async (choreId: string, memberId: string) => {
      const { data } = await (await complete(choreId, { memberId }, parent)).json();
      const res = await undoChore(
        call(`/chores/${choreId}/completions/${data.id}`, "DELETE", child),
        props({ id: choreId, completionId: data.id }),
      );
      return res.status;
    };
    expect(await undo(ownChore, childId)).toBe(200);
    expect(await undo(siblingChore, siblingId)).toBe(403);
  });
});

describe("lists and tasks", () => {
  it("adds items in their name, and removes only those", async () => {
    const added = await addItem(call(`/lists/${listId}/items`, "POST", child, { label: "Shampoo" }), props({ id: listId }));
    expect(added.status).toBe(201);
    const { data } = await added.json();
    expect(data.addedByMemberId).toBe(childId);
    const remove = (itemId: string) =>
      deleteItem(call(`/lists/${listId}/items/${itemId}`, "DELETE", child), props({ id: listId, itemId }));
    expect((await remove(parentItem)).status).toBe(403);
    expect((await remove(data.id)).status).toBe(200);
  });

  it("ticks, and changes nothing else", async () => {
    const item = (body: unknown) =>
      updateItem(call(`/lists/${listId}/items/${parentItem}`, "PATCH", child, body), props({ id: listId, itemId: parentItem }));
    expect((await item({ checked: 1 })).status).toBe(200);
    expect((await item({ label: "Shoes" })).status).toBe(403);
    const task = (body: unknown) => updateTask(call(`/tasks/${taskId}`, "PATCH", child, body), props({ id: taskId }));
    expect((await task({ completedAt: "2026-06-15T10:00:00.000Z" })).status).toBe(200);
    expect((await task({ title: "Changed" })).status).toBe(403);
  });
});

describe("picks, points and rewards", () => {
  it("are their own", async () => {
    const recipeId = randomUUID();
    await db.insert(schema.recipes).values({ id: recipeId, name: "Pasta" } as typeof schema.recipes.$inferInsert);
    const picked = (memberId: string, token: string) =>
      pick(call("/kids-picks", "POST", token, { recipeId, memberId, weekStart: "2026-06-15" }));
    expect((await picked(siblingId, child)).status).toBe(403);
    expect((await picked(childId, child)).status).toBe(201);
    const { data } = await (await picked(siblingId, parent)).json();
    expect((await unpick(call(`/kids-picks/${data.id}`, "DELETE", child), props({ id: data.id }))).status).toBe(403);

    const see = (id: string) => balance(call(`/family-members/${id}/balance`, "GET", child), props({ id }));
    expect((await see(childId)).status).toBe(200);
    expect((await see(siblingId)).status).toBe(403);

    const other = await redeem(call("/rewards/any/redeem", "POST", child, { memberId: siblingId, pin: "0000" }), props({ id: "any" }));
    expect((await other.json()).error.message).toBe("You can only redeem your own rewards");
  });
});

describe("what reaches a child", () => {
  it("is their own balance and their own notifications", async () => {
    expect((await getDashboardData({ userId: childUser, isChild: true })).balances.map((b) => b.memberId)).toEqual([childId]);
    expect((await getDashboardData({ userId: parentUser })).balances).toHaveLength(3);

    const id = randomUUID();
    await db.insert(schema.notifications).values({ id, memberId: parentId, type: "chore_completed", title: "Done" });
    const read = async (token: string) => {
      await markRead(call(`/notifications/${id}/read`, "POST", token), props({ id }));
      return (await db.query.notifications.findFirst({ where: eq(schema.notifications.id, id) }))!.readAt;
    };
    expect(await read(child)).toBeNull();
    expect(await read(parent)).not.toBeNull();
  });
});

it("a new child login without a member makes a kid", async () => {
  const body = { name: "Robin", username: "robin", password: "long-enough", role: "child" };
  expect((await createUser(call("/users", "POST", parent, body))).status).toBe(201);
  expect(await db.query.familyMembers.findFirst({ where: eq(schema.familyMembers.name, "Robin") })).toMatchObject({ isKid: 1 });
});

describe("signing a person out everywhere", () => {
  const sessions = async (userId: string) =>
    (await db.select().from(schema.refreshTokens).where(eq(schema.refreshTokens.userId, userId))).length;

  beforeEach(async () => {
    await storeRefreshToken(randomUUID(), childUser);
    await storeRefreshToken(randomUUID(), childUser);
    await storeRefreshToken(randomUUID(), parentUser);
  });

  it("ends their sessions and nobody else's", async () => {
    const res = await signOut(call(`/users/${childUser}/sign-out`, "POST", parent), props({ id: childUser }));
    expect(res.status).toBe(200);
    expect(await sessions(childUser)).toBe(0);
    expect(await sessions(parentUser)).toBe(1);
    const missing = await signOut(call("/users/nobody/sign-out", "POST", parent), props({ id: "nobody" }));
    expect(missing.status).toBe(404);
  });

  it("happens with a new password from an admin, but not with a new role or the admin's own password", async () => {
    const patch = (id: string, body: unknown) => updateUser(call(`/users/${id}`, "PATCH", parent, body), props({ id }));
    await patch(childUser, { role: "child" });
    expect(await sessions(childUser)).toBe(2);
    await patch(childUser, { password: "a-new-password" });
    expect(await sessions(childUser)).toBe(0);
    await patch(parentUser, { password: "a-new-password" });
    expect(await sessions(parentUser)).toBe(1);
  });
});
