import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { SignJWT } from "jose";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, refreshTokens } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken, storeRefreshToken, verifyAccessToken, durationToSeconds } from "@/lib/auth/jwt";
import { proxy, config } from "./proxy";

async function createUser() {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: "Proxy Tester",
    username: `proxy-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("unused-pw"),
    role: "admin",
  });
  return id;
}

async function expiredAccessToken(userId: string) {
  const past = Math.floor(Date.now() / 1000);
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(past - 3600)
    .setExpirationTime(past - 60)
    .sign(new TextEncoder().encode(process.env.JWT_SECRET!));
}

function req(path: string, cookies: Record<string, string> = {}) {
  const cookie = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
  return new NextRequest(`http://localhost${path}`, {
    headers: cookie ? { cookie } : {},
  });
}

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "test_secret_at_least_32_characters_long");
  vi.stubEnv("JWT_ACCESS_EXPIRY", "15m");
  vi.stubEnv("JWT_REFRESH_EXPIRY", "7d");
  vi.stubEnv("JWT_REMEMBER_EXPIRY", "90d");
  vi.stubEnv("COOKIE_SECURE", "false");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy: parallel requests after the access token expired", () => {
  it("share one rotation, so none of them loses the session", async () => {
    const userId = await createUser();
    const refresh = randomUUID();
    await storeRefreshToken(refresh, userId);
    const responses = await Promise.all([1, 2, 3].map(() => proxy(req("/dashboard", { refreshToken: refresh }))));
    const next = responses.map((r) => r.cookies.get("refreshToken")?.value);
    expect(next[0]).toBeTruthy();
    expect(next[0]).not.toBe(refresh);
    expect(new Set(next).size).toBe(1);
    expect(await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId))).toHaveLength(1);
  });

  it("stop sharing it after a few seconds, so an old token can't be replayed", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    try {
      const userId = await createUser();
      const refresh = randomUUID();
      await storeRefreshToken(refresh, userId);
      await proxy(req("/dashboard", { refreshToken: refresh }));
      vi.advanceTimersByTime(11_000);
      const late = await proxy(req("/dashboard", { refreshToken: refresh }));
      expect(late.cookies.get("accessToken")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("proxy: access token", () => {
  it("passes a request with a valid access token through without setting cookies", async () => {
    const userId = await createUser();
    const access = await signAccessToken(userId);
    const res = await proxy(req("/dashboard", { accessToken: access }));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get("accessToken")).toBeUndefined();
    expect(res.cookies.get("refreshToken")).toBeUndefined();
  });

  it("passes through a request with no cookies at all, without redirecting", async () => {
    const res = await proxy(req("/dashboard"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.getAll()).toHaveLength(0);
  });

  it("passes through (no rotation) when the access token is garbage and there is no refresh token", async () => {
    const res = await proxy(req("/dashboard", { accessToken: "garbage" }));
    expect(res.status).toBe(200);
    expect(res.cookies.get("accessToken")).toBeUndefined();
  });

  it("passes through when the access token is signed with another secret and there is no refresh token", async () => {
    const forged = await new SignJWT({ userId: "x" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("another-secret-entirely-different-value"));
    const res = await proxy(req("/dashboard", { accessToken: forged }));
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get("accessToken")).toBeUndefined();
  });
});

describe("proxy: silent refresh", () => {
  it("expired access + valid refresh rotates the session and sets both cookies", async () => {
    const userId = await createUser();
    const oldRefresh = randomUUID().replace(/-/g, "");
    await storeRefreshToken(oldRefresh, userId, "7d");
    const expired = await expiredAccessToken(userId);

    const res = await proxy(req("/dashboard", { accessToken: expired, refreshToken: oldRefresh }));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();

    const newAccess = res.cookies.get("accessToken")!;
    const newRefresh = res.cookies.get("refreshToken")!;
    expect(newAccess).toBeDefined();
    expect(newRefresh).toBeDefined();
    expect(newRefresh.value).not.toBe(oldRefresh);
    expect((await verifyAccessToken(newAccess.value))?.userId).toBe(userId);
    expect(newAccess.httpOnly).toBe(true);
    expect(newRefresh.httpOnly).toBe(true);
    expect(newAccess.path).toBe("/");
  });

  it("sets the access cookie to the access-token lifetime and the refresh cookie to the remaining refresh lifetime", async () => {
    const userId = await createUser();
    const oldRefresh = randomUUID().replace(/-/g, "");
    await storeRefreshToken(oldRefresh, userId, "7d");
    const res = await proxy(req("/", { refreshToken: oldRefresh }));

    expect(res.cookies.get("accessToken")!.maxAge).toBe(durationToSeconds("15m"));
    const refreshMaxAge = res.cookies.get("refreshToken")!.maxAge!;
    expect(refreshMaxAge).toBeGreaterThan(durationToSeconds("6d"));
    expect(refreshMaxAge).toBeLessThanOrEqual(durationToSeconds("7d") + 60);
  });

  // Was a bug (finding 18), same root cause as jwt.test.ts: rotateRefreshToken parsed the
  // SQLite UTC createdAt as local time, so the refresh cookie maxAge came out
  // short by the host's UTC offset. Pinned to a non-UTC zone so a regression
  // would show on every host.
  it("refresh cookie maxAge equals the full 7d session in a non-UTC timezone", async () => {
    const previousTz = process.env.TZ;
    process.env.TZ = "America/Chicago";
    try {
      const userId = await createUser();
      const oldRefresh = randomUUID().replace(/-/g, "");
      await storeRefreshToken(oldRefresh, userId, "7d");
      const res = await proxy(req("/", { refreshToken: oldRefresh }));
      expect(Math.abs(res.cookies.get("refreshToken")!.maxAge! - durationToSeconds("7d"))).toBeLessThan(60);
    } finally {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    }
  });

  it("rotation keeps the remember-me session length on the refresh cookie", async () => {
    const userId = await createUser();
    const oldRefresh = randomUUID().replace(/-/g, "");
    await storeRefreshToken(oldRefresh, userId, "90d");
    const res = await proxy(req("/", { refreshToken: oldRefresh }));
    const refreshMaxAge = res.cookies.get("refreshToken")!.maxAge!;
    expect(refreshMaxAge).toBeGreaterThan(durationToSeconds("89d"));
  });

  it("the old refresh token row is consumed by the rotation", async () => {
    const userId = await createUser();
    const oldRefresh = randomUUID().replace(/-/g, "");
    await storeRefreshToken(oldRefresh, userId, "7d");
    await proxy(req("/", { refreshToken: oldRefresh }));
    const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.token, oldRefresh));
    expect(rows).toHaveLength(0);
  });

  it("expired access + unknown refresh passes through without setting cookies", async () => {
    const userId = await createUser();
    const expired = await expiredAccessToken(userId);
    const res = await proxy(req("/dashboard", { accessToken: expired, refreshToken: randomUUID() }));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get("accessToken")).toBeUndefined();
    expect(res.cookies.get("refreshToken")).toBeUndefined();
  });

  it("expired access + expired refresh passes through without setting cookies", async () => {
    const userId = await createUser();
    const expiredRefresh = randomUUID().replace(/-/g, "");
    await db.insert(refreshTokens).values({
      token: expiredRefresh,
      userId,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    const res = await proxy(req("/", { accessToken: await expiredAccessToken(userId), refreshToken: expiredRefresh }));
    expect(res.cookies.get("accessToken")).toBeUndefined();
    expect(res.cookies.get("refreshToken")).toBeUndefined();
  });
});

describe("proxy: kiosk mode", () => {
  const blocked = ["/settings", "/settings/", "/settings/smtp", "/users", "/users/abc-123"];
  const allowed = ["/dashboard", "/recipes", "/settingsish", "/usersfoo", "/kiosk", "/"];

  it.each(blocked)("redirects %s to /dashboard when kiosk_mode=1", async (path) => {
    const userId = await createUser();
    const access = await signAccessToken(userId);
    const res = await proxy(req(path, { accessToken: access, kiosk_mode: "1" }));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("blocks /settings even with no session at all", async () => {
    const res = await proxy(req("/settings", { kiosk_mode: "1" }));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it.each(allowed)("does not block %s in kiosk mode", async (path) => {
    const userId = await createUser();
    const access = await signAccessToken(userId);
    const res = await proxy(req(path, { accessToken: access, kiosk_mode: "1" }));
    expect(res.headers.get("location")).toBeNull();
  });

  it("does not block /settings when kiosk_mode is not exactly '1'", async () => {
    const userId = await createUser();
    const access = await signAccessToken(userId);
    for (const value of ["0", "true", ""]) {
      const res = await proxy(req("/settings", { accessToken: access, kiosk_mode: value }));
      expect(res.headers.get("location")).toBeNull();
    }
  });

  it("does not block /settings without a kiosk cookie", async () => {
    const userId = await createUser();
    const access = await signAccessToken(userId);
    const res = await proxy(req("/settings", { accessToken: access }));
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("proxy matcher", () => {
  const matcher = (config.matcher as string[])[0]!;
  const re = new RegExp(`^${matcher}$`);

  it("runs on app pages", () => {
    expect(re.test("/dashboard")).toBe(true);
    expect(re.test("/settings")).toBe(true);
  });

  it("skips api routes, login, setup, PWA assets and static assets", () => {
    expect(re.test("/api/recipes")).toBe(false);
    expect(re.test("/login")).toBe(false);
    expect(re.test("/setup")).toBe(false);
    expect(re.test("/_next/static/chunk.js")).toBe(false);
    expect(re.test("/favicon.ico")).toBe(false);
    expect(re.test("/manifest.webmanifest")).toBe(false);
    expect(re.test("/sw.js")).toBe(false);
    expect(re.test("/icons/icon-192.png")).toBe(false);
    expect(re.test("/icons/icon-512.png")).toBe(false);
    expect(re.test("/icons/icon-maskable-512.png")).toBe(false);
    expect(re.test("/icons/apple-touch-icon.png")).toBe(false);
  });
});
