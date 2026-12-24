import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { refreshTokens, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { invalidateRefreshToken, rotateRefreshTokenOnce, signAccessToken, storeRefreshToken } from "@/lib/auth/jwt";
import { requireAuth } from "./middleware";

async function createUser() {
  const id = randomUUID();
  const passwordHash = await hashPassword("unused-pw");
  await db.insert(users).values({ id, name: "Auth Tester", username: `auth-${id.slice(0, 8)}`, passwordHash, role: "admin" });
  return id;
}

function req({ cookie, authorization }: { cookie?: string; authorization?: string }) {
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  if (authorization) headers.set("authorization", authorization);
  return new NextRequest("http://localhost/api/lists", { headers });
}

/** The signed-in user's id, or the HTTP status of the refusal. */
async function result(request: NextRequest) {
  const auth = await requireAuth(request);
  return auth instanceof Response ? auth.status : auth.user.id;
}

beforeEach(() => vi.stubEnv("JWT_SECRET", "test_secret_at_least_32_characters_long"));
afterEach(() => vi.unstubAllEnvs());

describe("requireAuth", () => {
  it("accepts an access token from the cookie or the header", async () => {
    const id = await createUser();
    const token = await signAccessToken(id);
    expect(await result(req({ cookie: `accessToken=${token}` }))).toBe(id);
    expect(await result(req({ authorization: `Bearer ${token}` }))).toBe(id);
  });

  it("accepts a browser session whose access token is gone or invalid, and does not use up the refresh token", async () => {
    const id = await createUser();
    const refresh = randomUUID();
    await storeRefreshToken(refresh, id);
    expect(await result(req({ cookie: `refreshToken=${refresh}` }))).toBe(id);
    expect(await result(req({ cookie: `accessToken=expired; refreshToken=${refresh}` }))).toBe(id);
    expect(await db.select().from(refreshTokens).where(eq(refreshTokens.token, refresh))).toHaveLength(1);
  });

  it("refuses a revoked or expired refresh token, and no session at all", async () => {
    const id = await createUser();
    const expired = randomUUID();
    await db.insert(refreshTokens).values({ token: expired, userId: id, expiresAt: new Date(Date.now() - 1000).toISOString() });
    expect(await result(req({ cookie: `refreshToken=${randomUUID()}` }))).toBe(401);
    expect(await result(req({ cookie: `refreshToken=${expired}` }))).toBe(401);
    expect(await result(req({}))).toBe(401);
  });

  it("accepts a refresh token rotated moments ago, until its replacement is revoked", async () => {
    const id = await createUser();
    const refresh = randomUUID();
    await storeRefreshToken(refresh, id);
    const rotation = rotateRefreshTokenOnce(refresh);
    expect(await result(req({ cookie: `refreshToken=${refresh}` }))).toBe(id); // sent while it was rotating
    const next = await rotation;
    expect(await result(req({ cookie: `refreshToken=${refresh}` }))).toBe(id);
    await invalidateRefreshToken(next!.refreshToken); // logged out
    expect(await result(req({ cookie: `refreshToken=${refresh}` }))).toBe(401);
    expect(await rotateRefreshTokenOnce(refresh)).toBeNull();
  });

  it("never falls back to the cookie when a client sends its own bearer token", async () => {
    const id = await createUser();
    const refresh = randomUUID();
    await storeRefreshToken(refresh, id);
    expect(await result(req({ authorization: "Bearer expired", cookie: `refreshToken=${refresh}` }))).toBe(401);
  });
});
