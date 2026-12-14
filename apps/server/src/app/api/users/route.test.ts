import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, familyMembers } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { GET, POST } from "./route";
import { PATCH, DELETE } from "./[id]/route";

type Role = "admin" | "family_manager" | "household_member";

/** Inserts a login directly. The password hash is a placeholder: these tests never log in with it. */
async function createLogin(role: Role) {
  const id = randomUUID();
  const suffix = id.slice(0, 8);
  await db.insert(users).values({
    id,
    name: `Route Test ${role} ${suffix}`,
    username: `route-${role}-${suffix}`,
    passwordHash: "not-a-real-hash",
    role,
  });
  return { id, token: await signAccessToken(id) };
}

function req(url: string, options: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  return new NextRequest(`http://localhost${url}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

const paramsFor = (id: string) => ({ params: Promise.resolve({ id }) });

describe("admin-only user routes: GET and POST /api/users", () => {
  it("lets an admin list users without password hashes", async () => {
    const admin = await createLogin("admin");
    const res = await GET(req("/api/users", { token: admin.token }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    const row = body.data.find((u: { id: string }) => u.id === admin.id);
    expect(row).toBeDefined();
    expect(row).not.toHaveProperty("passwordHash");
    expect(row).not.toHaveProperty("googleRefreshToken");
  });

  it("returns 403 with the FORBIDDEN envelope for a family_manager", async () => {
    const manager = await createLogin("family_manager");
    const res = await GET(req("/api/users", { token: manager.token }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body).toEqual({ data: null, error: { code: "FORBIDDEN", message: expect.any(String) } });
  });

  it("returns 403 for a household_member on GET and POST", async () => {
    const member = await createLogin("household_member");
    const list = await GET(req("/api/users", { token: member.token }));
    expect(list.status).toBe(403);

    // An empty body would be a 400 if the role check ran after validation, so 403 proves the check comes first.
    const create = await POST(req("/api/users", { method: "POST", token: member.token, body: {} }));
    expect(create.status).toBe(403);
    expect((await create.json()).error.code).toBe("FORBIDDEN");
  });

  it("creates a household_member login and a linked family member as an admin", async () => {
    const admin = await createLogin("admin");
    const username = `route-created-${randomUUID().slice(0, 8)}`;
    const res = await POST(
      req("/api/users", {
        method: "POST",
        token: admin.token,
        body: { name: "Created By Test", username, password: "longenough-pw", role: "household_member" },
      }),
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.data.role).toBe("household_member");
    expect(body.data).not.toHaveProperty("passwordHash");

    const member = await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, body.data.id) });
    expect(member?.name).toBe("Created By Test");
  });

  it("rejects an invalid body with 400 for an admin (validation after the role check)", async () => {
    const admin = await createLogin("admin");
    const res = await POST(
      req("/api/users", { method: "POST", token: admin.token, body: { name: "", username: "x", password: "short", role: "owner" } }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 401 without a token and 401 for an invalid token", async () => {
    const none = await GET(req("/api/users"));
    expect(none.status).toBe(401);
    expect((await none.json()).error.code).toBe("UNAUTHORIZED");

    const bogus = await GET(req("/api/users", { token: "not.a.jwt" }));
    expect(bogus.status).toBe(401);
  });
});

describe("admin-only user routes: PATCH and DELETE /api/users/[id]", () => {
  it("lets an admin change a user's role", async () => {
    const admin = await createLogin("admin");
    const target = await createLogin("household_member");
    const res = await PATCH(
      req(`/api/users/${target.id}`, { method: "PATCH", token: admin.token, body: { role: "family_manager" } }),
      paramsFor(target.id),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).data.role).toBe("family_manager");
  });

  it("returns 403 and leaves the role unchanged when a household_member tries to promote themselves", async () => {
    const member = await createLogin("household_member");
    const res = await PATCH(
      req(`/api/users/${member.id}`, { method: "PATCH", token: member.token, body: { role: "admin" } }),
      paramsFor(member.id),
    );
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("FORBIDDEN");

    const row = await db.query.users.findFirst({ where: eq(users.id, member.id) });
    expect(row?.role).toBe("household_member");
  });

  it("returns 403 for a family_manager trying to delete another user, and the user survives", async () => {
    const manager = await createLogin("family_manager");
    const target = await createLogin("household_member");
    const res = await DELETE(req(`/api/users/${target.id}`, { method: "DELETE", token: manager.token }), paramsFor(target.id));
    expect(res.status).toBe(403);
    const row = await db.query.users.findFirst({ where: eq(users.id, target.id) });
    expect(row).toBeDefined();
  });

  it("returns 404 for an admin acting on an unknown user id", async () => {
    const admin = await createLogin("admin");
    const missing = randomUUID();
    const patch = await PATCH(
      req(`/api/users/${missing}`, { method: "PATCH", token: admin.token, body: { name: "Nobody" } }),
      paramsFor(missing),
    );
    expect(patch.status).toBe(404);
    expect((await patch.json()).error.code).toBe("NOT_FOUND");

    const del = await DELETE(req(`/api/users/${missing}`, { method: "DELETE", token: admin.token }), paramsFor(missing));
    expect(del.status).toBe(404);
  });

  it("deletes a household_member as an admin and unlinks their family member", async () => {
    const admin = await createLogin("admin");
    const target = await createLogin("household_member");
    const memberId = randomUUID();
    await db.insert(familyMembers).values({ id: memberId, name: "Unlink Me", isKid: 0, userId: target.id });

    const res = await DELETE(req(`/api/users/${target.id}`, { method: "DELETE", token: admin.token }), paramsFor(target.id));
    expect(res.status).toBe(200);
    expect(await db.query.users.findFirst({ where: eq(users.id, target.id) })).toBeUndefined();
    const member = await db.query.familyMembers.findFirst({ where: eq(familyMembers.id, memberId) });
    expect(member?.userId).toBeNull();
    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));
  });

  it("refuses to delete or demote the last remaining admin with 409", async () => {
    // The test DB is shared with other files, so temporarily demote every other admin, then restore them.
    const others = (await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"))).map((u) => u.id);
    const lone = await createLogin("admin");
    try {
      for (const id of others) await db.update(users).set({ role: "family_manager" }).where(eq(users.id, id));

      const demote = await PATCH(
        req(`/api/users/${lone.id}`, { method: "PATCH", token: lone.token, body: { role: "family_manager" } }),
        paramsFor(lone.id),
      );
      expect(demote.status).toBe(409);
      expect((await demote.json()).error.code).toBe("CONFLICT");

      const del = await DELETE(req(`/api/users/${lone.id}`, { method: "DELETE", token: lone.token }), paramsFor(lone.id));
      expect(del.status).toBe(409);
      expect((await db.query.users.findFirst({ where: eq(users.id, lone.id) }))?.role).toBe("admin");
    } finally {
      for (const id of others) await db.update(users).set({ role: "admin" }).where(eq(users.id, id));
    }
  });
});
