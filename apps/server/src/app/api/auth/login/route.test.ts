import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, refreshTokens } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { verifyAccessToken, durationToSeconds, endAllSessions } from "@/lib/auth/jwt";
import { POST } from "./route";

vi.mock("@/lib/auth/password", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/auth/password")>();
  return { ...original, verifyPassword: vi.fn(original.verifyPassword) };
});

const PASSWORD = "correct-horse-battery";

async function createUser(overrides: { email?: string | null } = {}) {
  const id = randomUUID();
  const username = `login-${id.slice(0, 8)}`;
  const email = overrides.email === undefined ? `${username}@example.com` : overrides.email;
  await db.insert(users).values({
    id,
    name: "Login Tester",
    username,
    email,
    passwordHash: await hashPassword(PASSWORD),
    role: "admin",
  });
  return { id, username, email };
}

function loginReq(body: unknown) {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function refreshRowFor(token: string) {
  const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.token, token));
  return rows[0];
}

beforeEach(() => {
  vi.stubEnv("JWT_REMEMBER_EXPIRY", "90d");
  vi.stubEnv("JWT_REFRESH_EXPIRY", "7d");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/auth/login", () => {
  it("returns an access token and refresh token for a valid username + password", async () => {
    const user = await createUser();
    const res = await POST(loginReq({ username: user.username, password: PASSWORD }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(typeof body.data.accessToken).toBe("string");
    expect(body.data.refreshToken).toMatch(/^[0-9a-f]{64}$/);

    const payload = await verifyAccessToken(body.data.accessToken);
    expect(payload?.userId).toBe(user.id);
  });

  it("accepts the account email in place of the username", async () => {
    const user = await createUser();
    const res = await POST(loginReq({ username: user.email, password: PASSWORD }));
    expect(res.status).toBe(200);
    const payload = await verifyAccessToken((await res.json()).data.accessToken);
    expect(payload?.userId).toBe(user.id);
  });

  it("stores the refresh token with the long 'remember me' expiry (mobile always remembers)", async () => {
    const user = await createUser();
    const before = Date.now();
    const body = await (await POST(loginReq({ username: user.username, password: PASSWORD }))).json();
    const row = await refreshRowFor(body.data.refreshToken);
    expect(row?.userId).toBe(user.id);
    const expiresMs = new Date(row!.expiresAt).getTime();
    const expectedMs = before + durationToSeconds("90d") * 1000;
    expect(Math.abs(expiresMs - expectedMs)).toBeLessThan(60_000);
  });

  it("returns 401 for a wrong password", async () => {
    const user = await createUser();
    const res = await POST(loginReq({ username: user.username, password: "wrong-password" }));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("returns 401 for an unknown user, with the same message as a wrong password", async () => {
    const user = await createUser();
    const unknown = await POST(loginReq({ username: `nobody-${randomUUID()}`, password: PASSWORD }));
    const wrong = await POST(loginReq({ username: user.username, password: "nope" }));
    expect(unknown.status).toBe(401);
    const unknownBody = await unknown.json();
    const wrongBody = await wrong.json();
    expect(unknownBody.error.message).toBe(wrongBody.error.message);
  });

  it("does not issue a refresh row on failed login", async () => {
    const user = await createUser();
    const before = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, user.id));
    await POST(loginReq({ username: user.username, password: "wrong" }));
    const after = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, user.id));
    expect(after.length).toBe(before.length);
  });

  it("refuses the old password when the sessions are ended while it is being checked", async () => {
    const user = await createUser();
    vi.mocked(verifyPassword).mockImplementationOnce(async () => {
      await endAllSessions(user.id);
      return true;
    });
    const res = await POST(loginReq({ username: user.username, password: PASSWORD }));
    expect(res.status).toBe(401);
    expect(await db.select().from(refreshTokens).where(eq(refreshTokens.userId, user.id))).toHaveLength(0);
  });

  it("returns 400 when the body is missing fields", async () => {
    const res = await POST(loginReq({ username: "only-username" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for a non-JSON body", async () => {
    const res = await POST(loginReq("not json{"));
    expect(res.status).toBe(400);
  });

  it("returns 400 when the body is empty", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/auth/login", { method: "POST" }),
    );
    expect(res.status).toBe(400);
  });

  it("treats a user with no email as username-only (email lookup does not match null)", async () => {
    const user = await createUser({ email: null });
    const res = await POST(loginReq({ username: "", password: PASSWORD }));
    expect(res.status).toBe(401);
    const ok = await POST(loginReq({ username: user.username, password: PASSWORD }));
    expect(ok.status).toBe(200);
  });
});
