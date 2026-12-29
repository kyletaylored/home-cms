import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { ASSISTANT_ACTION_MAX_ROWS, ASSISTANT_ACTION_RETENTION_DAYS, type AssistantPermission } from "@home-cms/shared";
import { signAccessToken } from "@/lib/auth/jwt";
import { requireAuth } from "@/lib/auth/middleware";
import { createPasswordResetToken } from "@/lib/auth/password-reset";
import { db } from "@/lib/db/client";
import { assistantActions, familyMembers, mcpConnections, users } from "@/lib/db/schema";
import { runCleanupJob } from "@/lib/jobs/cleanup";
import { GET as listRoute, POST as createRoute } from "@/app/api/mcp-connections/route";
import { DELETE as revokeRoute, PATCH as updateRoute } from "@/app/api/mcp-connections/[id]/route";
import { POST as createDeviceRoute } from "@/app/api/devices/route";
import { GET as actionsRoute } from "@/app/api/assistant-actions/route";
import { DELETE as deleteUserRoute, PATCH as updateUserRoute } from "@/app/api/users/[id]/route";
import { POST as signOutRoute } from "@/app/api/users/[id]/sign-out/route";
import { POST as resetPasswordRoute } from "@/app/api/auth/reset-password/route";
import { DELETE as deleteMemberRoute } from "@/app/api/family-members/[id]/route";
import {
  authenticateConnection,
  createConnection,
  hashConnectionSecret,
  normalizePermissions,
  recordAssistantAction,
  revokeConnection,
} from "./connections";

type Person = { userId: string; memberId: string; token: string };

async function person(role: string): Promise<Person> {
  const userId = randomUUID();
  const memberId = randomUUID();
  await db.insert(users).values({ id: userId, name: role, username: `u-${userId}`, passwordHash: "x", role });
  await db.insert(familyMembers).values({ id: memberId, name: `Member ${role}`, userId });
  return { userId, memberId, token: await signAccessToken(userId) };
}

function request(path: string, who: Person | null, method = "GET", body?: unknown) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: who ? { authorization: `Bearer ${who.token}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const withId = (id: string) => ({ params: Promise.resolve({ id }) });

function create(who: Person | null, memberId: string, permissions: string[] = ["lists:write"], name = "Laptop") {
  return createRoute(request("/api/mcp-connections", who, "POST", { name, memberId, permissions }));
}

async function connect(memberId: string, permissions: AssistantPermission[] = ["lists:read"]) {
  return createConnection({ name: "Laptop", memberId, permissions, createdByMemberId: null });
}

/** The login goes first, then the member. */
async function removeFromFamily({ userId, memberId }: Person) {
  await deleteUserRoute(request(`/api/users/${userId}`, admin, "DELETE"), withId(userId));
  return deleteMemberRoute(request(`/api/family-members/${memberId}`, admin, "DELETE"), withId(memberId));
}

let admin: Person;
let manager: Person;
let member: Person;

beforeEach(async () => {
  await db.delete(assistantActions);
  await db.delete(mcpConnections);
  await db.delete(familyMembers);
  await db.delete(users);
  admin = await person("admin");
  manager = await person("family_manager");
  member = await person("household_member");
});

describe("who can connect an assistant", () => {
  it("lets admins and family managers, and nobody else", async () => {
    expect((await create(admin, admin.memberId)).status).toBe(201);
    expect((await create(manager, manager.memberId)).status).toBe(201);
    expect((await create(member, member.memberId)).status).toBe(403);
    expect((await create(null, member.memberId)).status).toBe(401);
    expect((await listRoute(request("/api/mcp-connections", member))).status).toBe(403);
    expect((await actionsRoute(request("/api/assistant-actions", member))).status).toBe(403);
  });

  it("refuses a child's login, for itself and as the one an assistant acts as", async () => {
    const child = await person("child");
    expect((await create(child, child.memberId)).status).toBe(403);
    expect((await listRoute(request("/api/mcp-connections", child))).status).toBe(403);
    expect((await create(admin, child.memberId)).status).toBe(400);
    // One made before they became a child stops working.
    expect(await authenticateConnection((await connect(child.memberId)).secret)).toBeNull();
  });

  it("doesn't let a manager borrow an admin's rights, when making or changing a connection", async () => {
    expect((await create(manager, admin.memberId)).status).toBe(403);
    expect((await create(manager, member.memberId)).status).toBe(201);

    const { connection } = await connect(admin.memberId);
    const change = (who: Person) =>
      updateRoute(
        request(`/api/mcp-connections/${connection.id}`, who, "PATCH", { permissions: ["delete", "lists:write"] }),
        withId(connection.id),
      );
    expect((await change(manager)).status).toBe(403);
    const changed = await change(admin);
    expect(changed.status).toBe(200);
    expect((await changed.json()).data.permissions).toEqual(["lists:read", "lists:write", "delete"]);
  });

  it("needs a member with a login, and valid input", async () => {
    const kidId = randomUUID();
    await db.insert(familyMembers).values({ id: kidId, name: "Kid", isKid: 1 });
    expect((await create(admin, kidId)).status).toBe(400);
    expect((await create(admin, "nobody")).status).toBe(404);
    expect((await create(admin, admin.memberId, [])).status).toBe(400);
    expect((await create(admin, admin.memberId, ["settings:write"])).status).toBe(400);
    expect((await create(admin, admin.memberId, ["lists:read"], "  ")).status).toBe(400);
  });
});

describe("the secret", () => {
  it("is returned once and stored only as a hash", async () => {
    const res = await create(admin, admin.memberId);
    const { connection, secret } = (await res.json()).data;
    expect(secret).toMatch(/^hcms_[\w-]{43}$/);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const [row] = await db.select().from(mcpConnections).where(eq(mcpConnections.id, connection.id));
    expect(row!.tokenHash).toBe(hashConnectionSecret(secret));
    expect(JSON.stringify(row)).not.toContain(secret);

    const list = await (await listRoute(request("/api/mcp-connections", admin))).text();
    expect(list).toContain(connection.id);
    expect(list).not.toContain(secret);
    expect(list).not.toContain(row!.tokenHash);
  });

  it("opens the connection and records when it was used", async () => {
    const { connection, secret } = await connect(admin.memberId);
    const session = await authenticateConnection(secret);
    expect(session).toMatchObject({ connectionId: connection.id, memberId: admin.memberId, role: "admin" });
    const [row] = await db.select().from(mcpConnections);
    expect(row!.lastUsedAt).not.toBeNull();
  });

  it("is refused when wrong, and as a login for the rest of the API", async () => {
    const { secret } = await connect(admin.memberId);
    expect(await authenticateConnection("")).toBeNull();
    expect(await authenticateConnection(`${secret}x`)).toBeNull();
    expect(await authenticateConnection(hashConnectionSecret(secret))).toBeNull();
    const asLogin = await requireAuth(request("/api/users", { ...admin, token: secret }));
    expect(asLogin).toBeInstanceOf(Response);
    expect((asLogin as Response).status).toBe(401);
  });

  it("stops working when the assistant is disconnected", async () => {
    const { connection, secret } = await connect(admin.memberId);
    const revoke = () =>
      revokeRoute(request(`/api/mcp-connections/${connection.id}`, manager, "DELETE"), withId(connection.id));
    expect((await revoke()).status).toBe(200);
    expect(await authenticateConnection(secret)).toBeNull();
    expect((await revoke()).status).toBe(404);
    expect((await (await listRoute(request("/api/mcp-connections", admin))).json()).data).toEqual([]);
  });
});

describe("rights", () => {
  it("are never more than the member's role at that moment", async () => {
    const { secret } = await connect(manager.memberId, ["recipes:write", "lists:write"]);
    expect((await authenticateConnection(secret))!.permissions.has("recipes:write")).toBe(true);

    await db.update(users).set({ role: "household_member" }).where(eq(users.id, manager.userId));
    const lowered = await authenticateConnection(secret);
    expect([...lowered!.permissions]).toEqual(["recipes:read", "lists:read", "lists:write"]);
    const [listed] = (await (await listRoute(request("/api/mcp-connections", admin))).json()).data;
    expect(listed.permissions).toContain("recipes:write");
    expect(listed.effectivePermissions).not.toContain("recipes:write");
  });

  it("let an area be seen when it can be changed, and ignore anything unknown", () => {
    expect(normalizePermissions(["lists:write", "settings:write", "lists:write"])).toEqual(["lists:read", "lists:write"]);
  });

  it("end with the member's login, even if they get a new one", async () => {
    const { secret } = await connect(member.memberId);
    const res = await deleteUserRoute(request(`/api/users/${member.userId}`, admin, "DELETE"), withId(member.userId));
    expect(res.status).toBe(200);
    expect(await authenticateConnection(secret)).toBeNull();
    await db.update(familyMembers).set({ userId: manager.userId }).where(eq(familyMembers.id, member.memberId));
    expect(await authenticateConnection(secret)).toBeNull();
  });
});

describe("the assistants someone connected for others", () => {
  async function madeByManager() {
    const make = async (memberId: string) => (await (await create(manager, memberId)).json()).data.secret as string;
    return { own: await make(manager.memberId), others: await make(member.memberId) };
  }

  it("end with that person's login", async () => {
    const secrets = await madeByManager();
    await deleteUserRoute(request(`/api/users/${manager.userId}`, admin, "DELETE"), withId(manager.userId));
    expect(await authenticateConnection(secrets.own)).toBeNull();
    expect(await authenticateConnection(secrets.others)).toBeNull();
  });

  it("end when that person is removed from the family", async () => {
    const { others } = await madeByManager();
    expect((await removeFromFamily(manager)).status).toBe(200);
    expect(await authenticateConnection(others)).toBeNull();
  });

  it("end when their role is lowered, but not when it is raised", async () => {
    const { own, others } = await madeByManager();
    const setRole = (role: string) =>
      updateUserRoute(request(`/api/users/${manager.userId}`, admin, "PATCH", { role }), withId(manager.userId));
    expect((await setRole("admin")).status).toBe(200);
    expect(await authenticateConnection(others)).not.toBeNull();
    expect((await setRole("household_member")).status).toBe(200);
    expect(await authenticateConnection(others)).toBeNull();
    expect((await authenticateConnection(own))!.role).toBe("household_member");
  });

  it("end with a password reset, like every session", async () => {
    const secrets = await madeByManager();
    const { secret: unrelated } = await connect(admin.memberId);
    const token = await createPasswordResetToken(manager.userId);
    const res = await resetPasswordRoute(
      request("/api/auth/reset-password", null, "POST", { token, newPassword: "a-new-password" }),
    );
    expect(res.status).toBe(200);
    expect(await authenticateConnection(secrets.own)).toBeNull();
    expect(await authenticateConnection(secrets.others)).toBeNull();
    expect(await authenticateConnection(unrelated)).not.toBeNull();
  });

  it("end when an admin signs them out everywhere", async () => {
    const secrets = await madeByManager();
    const { secret: unrelated } = await connect(admin.memberId);
    const res = await signOutRoute(
      request(`/api/users/${manager.userId}/sign-out`, admin, "POST"),
      withId(manager.userId),
    );
    expect(res.status).toBe(200);
    expect(await authenticateConnection(secrets.own)).toBeNull();
    expect(await authenticateConnection(secrets.others)).toBeNull();
    expect(await authenticateConnection(unrelated)).not.toBeNull();
  });

  it("end when an admin sets a new password for them", async () => {
    const secrets = await madeByManager();
    const { secret: unrelated } = await connect(admin.memberId);
    const body = { password: "a-new-password" };
    const res = await updateUserRoute(request(`/api/users/${manager.userId}`, admin, "PATCH", body), withId(manager.userId));
    expect(res.status).toBe(200);
    expect(await authenticateConnection(secrets.own)).toBeNull();
    expect(await authenticateConnection(secrets.others)).toBeNull();
    expect(await authenticateConnection(unrelated)).not.toBeNull();
  });
});

describe("an access token from a lost device", () => {
  const setPassword = (body: object) =>
    updateUserRoute(request(`/api/users/${manager.userId}`, admin, "PATCH", body), withId(manager.userId));

  it.each([
    [
      "an admin signs them out everywhere",
      () => signOutRoute(request(`/api/users/${manager.userId}/sign-out`, admin, "POST"), withId(manager.userId)),
    ],
    ["an admin sets a new password", () => setPassword({ password: "a-new-password" })],
    [
      "they reset their password",
      async () =>
        resetPasswordRoute(
          request("/api/auth/reset-password", null, "POST", {
            token: await createPasswordResetToken(manager.userId),
            newPassword: "a-new-password",
          }),
        ),
    ],
  ])("can't connect an assistant or a screen once %s", async (_when, endSessions) => {
    const addScreen = (who: Person) => createDeviceRoute(request("/api/devices", who, "POST", { name: "Hall" }));
    expect((await create(manager, manager.memberId)).status).toBe(201);
    expect((await addScreen(manager)).status).toBe(201);

    expect((await endSessions()).status).toBe(200);
    expect((await create(manager, manager.memberId)).status).toBe(401);
    expect((await addScreen(manager)).status).toBe(401);

    const again = { ...manager, token: await signAccessToken(manager.userId) };
    expect((await create(again, manager.memberId)).status).toBe(201);
    expect((await create(admin, admin.memberId)).status).toBe(201);
  });

  it("keeps working when only their name or role changes, and the answer has no session number", async () => {
    const res = await setPassword({ name: "New name" });
    expect(res.status).toBe(200);
    expect((await res.json()).data).not.toHaveProperty("sessionVersion");
    expect((await create(manager, manager.memberId)).status).toBe(201);
  });
});

describe("the activity log", () => {
  it("answers a page far past the end", async () => {
    const res = await actionsRoute(request("/api/assistant-actions?page=99999999999999999999", admin));
    expect(res.status).toBe(200);
  });

  it("outlives the member, whose connections are removed", async () => {
    const { connection, secret } = await connect(member.memberId);
    await recordAssistantAction((await authenticateConnection(secret))!, "add_task", 'Added the task "Bins"');

    expect((await removeFromFamily(member)).status).toBe(200);
    expect(await db.select().from(mcpConnections).where(eq(mcpConnections.id, connection.id))).toEqual([]);
    expect(await authenticateConnection(secret)).toBeNull();

    const page = (await (await actionsRoute(request("/api/assistant-actions", admin))).json()).data;
    expect(page).toMatchObject({ total: 1, page: 1, limit: 20 });
    expect(page.items[0]).toMatchObject({
      connectionId: null,
      connectionName: "Laptop",
      memberId: null,
      memberName: null,
      summary: 'Added the task "Bins"',
    });
  });

  it("keeps 90 days and 1,000 rows, and drops connections that ended before that", async () => {
    const now = new Date("2026-12-27T12:00:00.000Z");
    const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
    const old = await connect(admin.memberId);
    const recent = await connect(admin.memberId);
    const working = await connect(admin.memberId);
    revokeConnection(old.connection.id);
    revokeConnection(recent.connection.id);
    await db
      .update(mcpConnections)
      .set({ revokedAt: daysAgo(ASSISTANT_ACTION_RETENTION_DAYS + 1) })
      .where(eq(mcpConnections.id, old.connection.id));

    const action = (id: string, createdAt: string) => ({
      id,
      connectionName: "Laptop",
      tool: "add_task",
      summary: id,
      createdAt,
    });
    await db.insert(assistantActions).values(action("too-old", daysAgo(ASSISTANT_ACTION_RETENTION_DAYS + 1)));
    for (let i = 0; i < ASSISTANT_ACTION_MAX_ROWS + 5; i += 100) {
      const size = Math.min(100, ASSISTANT_ACTION_MAX_ROWS + 5 - i);
      await db
        .insert(assistantActions)
        .values(Array.from({ length: size }, (_, n) => action(`row-${i + n}`, new Date(now.getTime() - (i + n) * 1000).toISOString())));
    }

    expect((await runCleanupJob(now)).deletedAssistantActions).toBe(6);
    const kept = (await db.select({ id: assistantActions.id }).from(assistantActions)).map((row) => row.id);
    expect(kept).toHaveLength(ASSISTANT_ACTION_MAX_ROWS);
    expect(kept).toContain("row-0");
    expect(kept).not.toContain(`row-${ASSISTANT_ACTION_MAX_ROWS}`);
    const connections = (await db.select({ id: mcpConnections.id }).from(mcpConnections)).map((row) => row.id);
    expect(connections.sort()).toEqual([recent.connection.id, working.connection.id].sort());
  });
});
