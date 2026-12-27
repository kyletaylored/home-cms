import { describe, it, expect, beforeAll, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, familyMembers, recipes, scheduledJobs } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken } from "@/lib/auth/jwt";
import { createRecipe } from "@/test/fixtures";
import { GET as meGET } from "@/app/api/auth/me/route";
import { POST } from "./route";

beforeAll(() => {
  vi.stubEnv("ENCRYPTION_KEY", "f".repeat(64));
});

async function createUser(role: string) {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: `Factory ${role}`,
    username: `factory-${role}-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("pw"),
    role,
  });
  await db.insert(familyMembers).values({ id: randomUUID(), name: `Factory ${role}`, isKid: 0, userId: id });
  return { id, token: await signAccessToken(id) };
}

function resetReq(body: unknown, token?: string) {
  return new NextRequest("http://localhost/api/settings/factory-reset", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function recipeExists(id: string) {
  return (await db.select().from(recipes).where(eq(recipes.id, id))).length > 0;
}

describe("POST /api/settings/factory-reset auth", () => {
  it("returns 401 with no token and does not reset anything", async () => {
    const recipeId = await createRecipe({ name: `Survivor ${randomUUID()}` });
    const res = await POST(resetReq({ mode: "data-only", confirm: "RESET" }));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
    expect(await recipeExists(recipeId)).toBe(true);
  });

  it("returns 401 with an invalid token and does not reset anything", async () => {
    const recipeId = await createRecipe({ name: `Survivor ${randomUUID()}` });
    const res = await POST(resetReq({ mode: "full", confirm: "RESET" }, "bogus.token.value"));
    expect(res.status).toBe(401);
    expect(await recipeExists(recipeId)).toBe(true);
  });

  it.each(["family_manager", "household_member"])("returns 403 for a %s and does not reset", async (role) => {
    const user = await createUser(role);
    const recipeId = await createRecipe({ name: `Survivor ${randomUUID()}` });
    const res = await POST(resetReq({ mode: "data-only", confirm: "RESET" }, user.token));
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("FORBIDDEN");
    expect(await recipeExists(recipeId)).toBe(true);
  });
});

describe("POST /api/settings/factory-reset validation", () => {
  it("returns 400 when confirm is not exactly RESET", async () => {
    const admin = await createUser("admin");
    const recipeId = await createRecipe({ name: `Survivor ${randomUUID()}` });
    for (const confirm of ["reset", "RESET ", "yes", ""]) {
      const res = await POST(resetReq({ mode: "data-only", confirm }, admin.token));
      expect(res.status).toBe(400);
    }
    expect(await recipeExists(recipeId)).toBe(true);
  });

  it("returns 400 when confirm is missing", async () => {
    const admin = await createUser("admin");
    const res = await POST(resetReq({ mode: "data-only" }, admin.token));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for an unknown mode", async () => {
    const admin = await createUser("admin");
    const res = await POST(resetReq({ mode: "nuke-everything", confirm: "RESET" }, admin.token));
    expect(res.status).toBe(400);
  });

  it("returns 400 when mode is missing", async () => {
    const admin = await createUser("admin");
    const res = await POST(resetReq({ confirm: "RESET" }, admin.token));
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-JSON body", async () => {
    const admin = await createUser("admin");
    const res = await POST(resetReq("not json", admin.token));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/settings/factory-reset success", () => {
  it("data-only: returns the mode, wipes household data, keeps the caller's login", async () => {
    const admin = await createUser("admin");
    const recipeId = await createRecipe({ name: `Wiped ${randomUUID()}` });
    const res = await POST(resetReq({ mode: "data-only", confirm: "RESET" }, admin.token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ data: { mode: "data-only" }, error: null });
    expect(await recipeExists(recipeId)).toBe(false);

    // The admin's session still works after a data-only reset.
    const stillUser = await db.select().from(users).where(eq(users.id, admin.id));
    expect(stillUser).toHaveLength(1);
  });

  it("full: returns the mode and invalidates the caller's session (user row is gone)", async () => {
    const admin = await createUser("admin");
    const res = await POST(resetReq({ mode: "full", confirm: "RESET" }, admin.token));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ mode: "full" });

    const remaining = await db.select().from(users).where(eq(users.id, admin.id));
    expect(remaining).toHaveLength(0);

    // Using the pre-reset access token afterwards must be rejected.
    const after = await meGET(
      new NextRequest("http://localhost/api/auth/me", {
        headers: { authorization: `Bearer ${admin.token}` },
      }),
    );
    expect(after.status).toBe(401);
  });
});

describe("POST /api/settings/factory-reset during a calendar sync", () => {
  it.each(["data-only", "full"])("refuses a %s reset with 409 and deletes nothing", async (mode) => {
    const admin = await createUser("admin");
    const recipeId = await createRecipe({ name: `Survivor ${randomUUID()}` });
    await db.insert(scheduledJobs).values({ id: "calendar-sync", lastStatus: "running" });
    try {
      const res = await POST(resetReq({ mode, confirm: "RESET" }, admin.token));
      expect(res.status).toBe(409);
      expect((await res.json()).error.code).toBe("CONFLICT");
      expect(await recipeExists(recipeId)).toBe(true);
    } finally {
      await db.delete(scheduledJobs).where(eq(scheduledJobs.id, "calendar-sync"));
    }
  });
});
