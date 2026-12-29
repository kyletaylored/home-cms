import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { SignJWT } from "jose";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, refreshTokens } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import {
  signAccessToken,
  verifyAccessToken,
  storeRefreshToken,
  rotateRefreshToken,
  createSession,
  endAllSessions,
  refreshTokenExpiry,
  durationToSeconds,
  accessTokenExpiry,
} from "@/lib/auth/jwt";

async function createUser() {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: "Jwt Tester",
    username: `jwt-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("unused-pw"),
    role: "admin",
  });
  return id;
}

async function expiresAtOf(token: string) {
  const row = (await db.select().from(refreshTokens).where(eq(refreshTokens.token, token)))[0];
  return row ? new Date(row.expiresAt).getTime() : null;
}

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "test_secret_at_least_32_characters_long");
  vi.stubEnv("JWT_ACCESS_EXPIRY", "15m");
  vi.stubEnv("JWT_REMEMBER_EXPIRY", "90d");
  vi.stubEnv("JWT_REFRESH_EXPIRY", "7d");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("refreshTokenExpiry / durationToSeconds", () => {
  it("picks the remember-me duration when checked, the default otherwise", () => {
    expect(refreshTokenExpiry(true)).toBe("90d");
    expect(refreshTokenExpiry(false)).toBe("7d");
  });

  it("falls back to 90d / 7d when the env vars are unset", () => {
    vi.unstubAllEnvs();
    delete process.env.JWT_REMEMBER_EXPIRY;
    delete process.env.JWT_REFRESH_EXPIRY;
    expect(refreshTokenExpiry(true)).toBe("90d");
    expect(refreshTokenExpiry(false)).toBe("7d");
  });

  it("converts duration strings to seconds and rejects malformed ones", () => {
    expect(durationToSeconds("45s")).toBe(45);
    expect(durationToSeconds("15m")).toBe(900);
    expect(durationToSeconds("1h")).toBe(3600);
    expect(durationToSeconds("30d")).toBe(2_592_000);
    expect(() => durationToSeconds("forever")).toThrow("Invalid duration");
    expect(() => durationToSeconds("10x")).toThrow("Invalid duration");
  });

  it("reads the access expiry from JWT_ACCESS_EXPIRY", () => {
    expect(accessTokenExpiry()).toBe("15m");
  });
});

describe("access tokens", () => {
  it("round-trips the userId claim", async () => {
    const token = await signAccessToken("user-123");
    expect(await verifyAccessToken(token)).toEqual({ userId: "user-123" });
  });

  it("rejects a token signed with a different secret", async () => {
    const forged = await new SignJWT({ userId: "user-123" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("a-completely-different-secret-value-here"));
    expect(await verifyAccessToken(forged)).toBeNull();
  });

  it("rejects a token signed with the right secret but another algorithm", async () => {
    const other = await new SignJWT({ userId: "user-123" })
      .setProtectedHeader({ alg: "HS512" })
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));
    expect(await verifyAccessToken(other)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const expired = await new SignJWT({ userId: "user-123" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));
    expect(await verifyAccessToken(expired)).toBeNull();
  });

  it("rejects a tampered payload", async () => {
    const token = await signAccessToken("user-123");
    const [header, , signature] = token.split(".");
    const forgedPayload = Buffer.from(JSON.stringify({ userId: "admin-999" })).toString("base64url");
    expect(await verifyAccessToken(`${header}.${forgedPayload}.${signature}`)).toBeNull();
  });

  it("rejects garbage and an empty string", async () => {
    expect(await verifyAccessToken("garbage")).toBeNull();
    expect(await verifyAccessToken("")).toBeNull();
  });

  it("rejects a validly signed token whose payload has no userId", async () => {
    const noUser = await new SignJWT({ sub: "x" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));
    expect(await verifyAccessToken(noUser)).toBeNull();
  });
});

describe("endAllSessions", () => {
  it("refuses that user's older tokens at once, and accepts ones from a new sign-in", async () => {
    const userId = await createUser();
    const other = await createUser();
    const old = await signAccessToken(userId);
    const others = await signAccessToken(other);
    const refresh = randomUUID();
    await storeRefreshToken(refresh, userId);

    await endAllSessions(userId);
    expect(await verifyAccessToken(old)).toBeNull();
    expect(await rotateRefreshToken(refresh)).toBeNull();
    expect(await verifyAccessToken(others)).toEqual({ userId: other });
    expect(await verifyAccessToken(await signAccessToken(userId))).toEqual({ userId });
  });

  it("treats a token from before the update as valid until the sessions are ended", async () => {
    const userId = await createUser();
    const legacy = await new SignJWT({ userId })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET));
    expect(await verifyAccessToken(legacy)).toEqual({ userId });
    await endAllSessions(userId);
    expect(await verifyAccessToken(legacy)).toBeNull();
  });

  it("leaves nothing usable from a rotation that runs at the same time", async () => {
    const userId = await createUser();
    const refresh = randomUUID();
    await storeRefreshToken(refresh, userId);
    const [rotated] = await Promise.all([rotateRefreshToken(refresh), endAllSessions(userId)]);
    if (rotated) {
      expect(await verifyAccessToken(rotated.accessToken)).toBeNull();
      expect(await rotateRefreshToken(rotated.refreshToken)).toBeNull();
    }
    expect(await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId))).toHaveLength(0);
  });
});

describe("createSession", () => {
  it("makes tokens that work", async () => {
    const userId = await createUser();
    const user = (await db.query.users.findFirst({ where: eq(users.id, userId) }))!;
    const session = await createSession(user, "90d");
    expect(await verifyAccessToken(session!.accessToken)).toEqual({ userId });
    expect(await rotateRefreshToken(session!.refreshToken)).not.toBeNull();
  });

  it("refuses, and stores nothing, when the sessions were ended after the user was read", async () => {
    const userId = await createUser();
    const user = (await db.query.users.findFirst({ where: eq(users.id, userId) }))!;
    await endAllSessions(userId);
    expect(await createSession(user)).toBeNull();
    expect(await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId))).toHaveLength(0);
  });

  it("refuses when someone changed their own password meanwhile, which keeps their sessions", async () => {
    const userId = await createUser();
    const user = (await db.query.users.findFirst({ where: eq(users.id, userId) }))!;
    await db.update(users).set({ passwordHash: "another-hash" }).where(eq(users.id, userId));
    expect(await createSession(user)).toBeNull();
  });

  it("refuses a user who was deleted meanwhile", async () => {
    expect(await createSession({ id: randomUUID(), sessionVersion: 0, passwordHash: "x" })).toBeNull();
  });
});

describe("rotateRefreshToken", () => {
  it("issues a new access token and a new refresh token, removing the old row", async () => {
    const userId = await createUser();
    const old = randomUUID().replace(/-/g, "");
    await storeRefreshToken(old, userId, "7d");

    const rotated = await rotateRefreshToken(old);
    expect(rotated).not.toBeNull();
    expect(rotated!.refreshToken).not.toBe(old);
    expect((await verifyAccessToken(rotated!.accessToken))?.userId).toBe(userId);
    expect(await expiresAtOf(old)).toBeNull();
    expect(await expiresAtOf(rotated!.refreshToken)).not.toBeNull();
  });

  it("returns null for an unknown token", async () => {
    expect(await rotateRefreshToken(randomUUID())).toBeNull();
  });

  it("returns null and deletes an expired token", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await db.insert(refreshTokens).values({
      token,
      userId,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    expect(await rotateRefreshToken(token)).toBeNull();
    expect(await expiresAtOf(token)).toBeNull();
  });

  it("a second rotation of the same token fails (no double-spend)", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await storeRefreshToken(token, userId, "7d");
    expect(await rotateRefreshToken(token)).not.toBeNull();
    expect(await rotateRefreshToken(token)).toBeNull();
  });

  it("keeps a 7-day session at roughly 7 days after rotation", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await storeRefreshToken(token, userId, "7d");
    const rotated = await rotateRefreshToken(token);
    const remainingMs = new Date(rotated!.refreshExpiresAt).getTime() - Date.now();
    expect(remainingMs).toBeGreaterThan(durationToSeconds("6d") * 1000);
    expect(remainingMs).toBeLessThanOrEqual(durationToSeconds("7d") * 1000 + 60_000);
  });

  it("preserves a 90-day 'remember me' session length across rotations", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await storeRefreshToken(token, userId, refreshTokenExpiry(true));

    const first = await rotateRefreshToken(token);
    const second = await rotateRefreshToken(first!.refreshToken);
    const remainingMs = new Date(second!.refreshExpiresAt).getTime() - Date.now();
    // Must still be ~90 days out, not collapsed to the 7-day default.
    expect(remainingMs).toBeGreaterThan(durationToSeconds("89d") * 1000);
    expect(remainingMs).toBeLessThanOrEqual(durationToSeconds("90d") * 1000 + 60_000);
  });

  it("the remaining lifetime is the original duration, regardless of the current env default", async () => {
    const userId = await createUser();
    const token = randomUUID().replace(/-/g, "");
    await storeRefreshToken(token, userId, "90d");
    // Changing the default after login must not shorten an existing remembered session.
    vi.stubEnv("JWT_REMEMBER_EXPIRY", "1d");
    const rotated = await rotateRefreshToken(token);
    const remainingMs = new Date(rotated!.refreshExpiresAt).getTime() - Date.now();
    expect(remainingMs).toBeGreaterThan(durationToSeconds("89d") * 1000);
  });

  // Finding 18: createdAt is written by SQLite's datetime('now') (UTC, no zone
  // suffix). rotateRefreshToken used to parse it with new Date(), which treats that
  // string as local time, so the computed "original session length" was skewed
  // by the host's UTC offset. It's now parsed as UTC. The test pins TZ to a non-UTC zone so a
  // regression would show on every host.
  it("computes the original session length exactly in a non-UTC timezone", async () => {
    const previousTz = process.env.TZ;
    process.env.TZ = "America/Chicago";
    try {
      const userId = await createUser();
      const token = randomUUID().replace(/-/g, "");
      await storeRefreshToken(token, userId, "90d");
      const rotated = await rotateRefreshToken(token);
      const remainingMs = new Date(rotated!.refreshExpiresAt).getTime() - Date.now();
      expect(Math.abs(remainingMs - durationToSeconds("90d") * 1000)).toBeLessThan(60_000);
    } finally {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    }
  });
});
