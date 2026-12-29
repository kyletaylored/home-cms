import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, refreshTokens } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { verifyAccessToken, durationToSeconds } from "@/lib/auth/jwt";

vi.mock("@/lib/auth/password", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/auth/password")>();
  return { ...original, verifyPassword: vi.fn(original.verifyPassword) };
});

// next/headers only works inside a request scope; replace it with an in-memory
// cookie jar so loginAction can run under Vitest.
const jar = new Map<string, { value: string; maxAge?: number }>();
const cookieStore = {
  set: vi.fn((name: string, value: string, opts?: { maxAge?: number }) => {
    jar.set(name, { value, maxAge: opts?.maxAge });
  }),
  get: vi.fn((name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined)),
  delete: vi.fn((name: string) => {
    jar.delete(name);
  }),
};
vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => new Headers({ host: "localhost:3000" }),
}));

const { loginAction } = await import("./actions");

const PASSWORD = "action-password-123";

async function createUser() {
  const id = randomUUID();
  const username = `action-${id.slice(0, 8)}`;
  const email = `${username}@example.com`;
  await db.insert(users).values({
    id,
    name: "Action Tester",
    username,
    email,
    passwordHash: await hashPassword(PASSWORD),
    role: "admin",
  });
  return { id, username, email };
}

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  jar.clear();
  cookieStore.set.mockClear();
  vi.stubEnv("JWT_REMEMBER_EXPIRY", "90d");
  vi.stubEnv("JWT_REFRESH_EXPIRY", "7d");
  vi.stubEnv("COOKIE_SECURE", "false");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("loginAction (web login)", () => {
  it("sets accessToken and refreshToken cookies on success", async () => {
    const user = await createUser();
    const result = await loginAction(form({ username: user.username, password: PASSWORD }));
    expect(result).toEqual({ success: true });

    const access = jar.get("accessToken")!.value;
    const refresh = jar.get("refreshToken")!.value;
    expect((await verifyAccessToken(access))?.userId).toBe(user.id);
    expect(refresh).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepts the email address as the identifier", async () => {
    const user = await createUser();
    const result = await loginAction(form({ username: user.email, password: PASSWORD }));
    expect(result).toEqual({ success: true });
  });

  it("trims surrounding whitespace from the identifier", async () => {
    const user = await createUser();
    const result = await loginAction(form({ username: `  ${user.username}  `, password: PASSWORD }));
    expect(result).toEqual({ success: true });
  });

  it("without rememberMe, the refresh cookie and row use the short session length", async () => {
    const user = await createUser();
    await loginAction(form({ username: user.username, password: PASSWORD }));
    const cookie = jar.get("refreshToken")!;
    expect(cookie.maxAge).toBe(durationToSeconds("7d"));
    const row = (await db.select().from(refreshTokens).where(eq(refreshTokens.token, cookie.value)))[0];
    const remainingMs = new Date(row!.expiresAt).getTime() - Date.now();
    expect(remainingMs).toBeLessThanOrEqual(durationToSeconds("7d") * 1000);
    expect(remainingMs).toBeGreaterThan(durationToSeconds("7d") * 1000 - 60_000);
  });

  it("with rememberMe=1, the refresh cookie and row use the long session length", async () => {
    const user = await createUser();
    await loginAction(form({ username: user.username, password: PASSWORD, rememberMe: "1" }));
    const cookie = jar.get("refreshToken")!;
    expect(cookie.maxAge).toBe(durationToSeconds("90d"));
    const row = (await db.select().from(refreshTokens).where(eq(refreshTokens.token, cookie.value)))[0];
    const remainingMs = new Date(row!.expiresAt).getTime() - Date.now();
    expect(remainingMs).toBeGreaterThan(durationToSeconds("89d") * 1000);
  });

  it("treats any rememberMe value other than '1' as unchecked", async () => {
    const user = await createUser();
    for (const value of ["on", "true", "0", ""]) {
      jar.clear();
      await loginAction(form({ username: user.username, password: PASSWORD, rememberMe: value }));
      expect(jar.get("refreshToken")!.maxAge).toBe(durationToSeconds("7d"));
    }
  });

  it("returns a generic error for a wrong password and sets no cookies", async () => {
    const user = await createUser();
    const result = await loginAction(form({ username: user.username, password: "wrong" }));
    expect(result).toEqual({ error: "Wrong username or password" });
    expect(jar.size).toBe(0);
  });

  it("refuses the old password, and sets no cookies, when it is changed while being checked", async () => {
    const user = await createUser();
    vi.mocked(verifyPassword).mockImplementationOnce(async () => {
      await db.update(users).set({ passwordHash: "changed" }).where(eq(users.id, user.id));
      return true;
    });
    const result = await loginAction(form({ username: user.username, password: PASSWORD }));
    expect(result).toEqual({ error: "Wrong username or password" });
    expect(jar.size).toBe(0);
  });

  it("returns the same generic error for an unknown user", async () => {
    const result = await loginAction(form({ username: `ghost-${randomUUID()}`, password: PASSWORD }));
    expect(result).toEqual({ error: "Wrong username or password" });
    expect(jar.size).toBe(0);
  });

  it("returns an error when fields are missing entirely", async () => {
    const result = await loginAction(new FormData());
    expect(result).toEqual({ error: "Wrong username or password" });
  });

  it("sets httpOnly, lax cookies with path /", async () => {
    const user = await createUser();
    await loginAction(form({ username: user.username, password: PASSWORD }));
    for (const call of cookieStore.set.mock.calls) {
      const opts = call[2] as { httpOnly: boolean; sameSite: string; path: string; secure: boolean };
      expect(opts.httpOnly).toBe(true);
      expect(opts.sameSite).toBe("lax");
      expect(opts.path).toBe("/");
      expect(opts.secure).toBe(false);
    }
  });
});
