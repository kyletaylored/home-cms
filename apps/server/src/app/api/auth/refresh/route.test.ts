import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, refreshTokens } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { storeRefreshToken, verifyAccessToken } from "@/lib/auth/jwt";
import { POST } from "./route";

async function createUser() {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: "Refresh Tester",
    username: `refresh-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("unused-pw"),
    role: "admin",
  });
  return id;
}

function refreshReq(body: unknown) {
  return new NextRequest("http://localhost/api/auth/refresh", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("JWT_REMEMBER_EXPIRY", "90d");
  vi.stubEnv("JWT_REFRESH_EXPIRY", "7d");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/auth/refresh", () => {
  it("exchanges a valid refresh token for a new access + refresh pair", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await storeRefreshToken(token, userId, "7d");

    const res = await POST(refreshReq({ refreshToken: token }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(body.data.refreshToken).toMatch(/^[0-9a-f]{64}$/);
    expect(body.data.refreshToken).not.toBe(token);
    expect(new Date(body.data.refreshExpiresAt).getTime()).toBeGreaterThan(Date.now());

    expect((await verifyAccessToken(body.data.accessToken))?.userId).toBe(userId);
  });

  it("rotates: the old refresh token is removed and can no longer be used (reuse rejected)", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await storeRefreshToken(token, userId, "7d");

    const first = await POST(refreshReq({ refreshToken: token }));
    expect(first.status).toBe(200);

    const reuse = await POST(refreshReq({ refreshToken: token }));
    expect(reuse.status).toBe(401);
    expect((await reuse.json()).error.code).toBe("UNAUTHORIZED");

    const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.token, token));
    expect(rows).toHaveLength(0);
  });

  it("the rotated refresh token works exactly once more in a chain", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await storeRefreshToken(token, userId, "7d");

    const second = await (await POST(refreshReq({ refreshToken: token }))).json();
    const third = await POST(refreshReq({ refreshToken: second.data.refreshToken }));
    expect(third.status).toBe(200);
    expect((await third.json()).data.refreshToken).not.toBe(second.data.refreshToken);
  });

  it("rejects an expired refresh token with 401 and deletes it", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await db.insert(refreshTokens).values({
      token,
      userId,
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });

    const res = await POST(refreshReq({ refreshToken: token }));
    expect(res.status).toBe(401);
    const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.token, token));
    expect(rows).toHaveLength(0);
  });

  it("rejects an unknown refresh token with 401", async () => {
    const res = await POST(refreshReq({ refreshToken: randomUUID() }));
    expect(res.status).toBe(401);
    expect((await res.json()).error.message).toBe("Invalid or expired refresh token");
  });

  it("returns 400 when refreshToken is missing", async () => {
    const res = await POST(refreshReq({}));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 when refreshToken is not a string", async () => {
    const res = await POST(refreshReq({ refreshToken: 12345 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-JSON body", async () => {
    const res = await POST(refreshReq("not json"));
    expect(res.status).toBe(400);
  });

  it("does not accept an access token in place of a refresh token", async () => {
    const userId = await createUser();
    const { signAccessToken } = await import("@/lib/auth/jwt");
    const access = await signAccessToken(userId);
    const res = await POST(refreshReq({ refreshToken: access }));
    expect(res.status).toBe(401);
  });
});
