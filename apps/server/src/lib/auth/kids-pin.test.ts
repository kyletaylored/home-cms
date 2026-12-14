import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { rewards, settings, users, SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { signAccessToken } from "@/lib/auth/jwt";
import {
  PIN_LIMITS,
  checkKidsModePin,
  pinAttemptKey,
  pinLockedResponse,
  resetKidsPinLimiter,
} from "./kids-pin";
import { POST as verifyPinRoute } from "@/app/api/auth/verify-pin/route";
import { POST as redeemRoute } from "@/app/api/rewards/[id]/redeem/route";
import { POST as setPinRoute } from "@/app/api/settings/kids-pin/route";

const PIN = "4821";
const WRONG = "0000";

async function fail(key: string, times: number) {
  for (let i = 0; i < times; i++) {
    expect((await checkKidsModePin(WRONG, key)).status).toBe("invalid");
  }
}

let deviceSeq = 0;
// 20 wrong attempts spread over 5 never-before-seen devices (4 each, under
// the device limit), so only the household bucket trips.
async function failHousehold() {
  for (let d = 0; d < 5; d++) await fail(`u|h${deviceSeq++}`, 4);
}

async function householdLockSeconds(): Promise<number> {
  const r = await checkKidsModePin(PIN, `u|probe${deviceSeq++}`);
  if (r.status !== "locked") throw new Error(`expected a household lockout, got ${r.status}`);
  return r.retryAfterSeconds;
}

function advance(ms: number) {
  vi.setSystemTime(Date.now() + ms);
}

beforeAll(async () => {
  // Cost 4 keeps the suite fast; the limiter doesn't care about bcrypt cost.
  await setSetting(SETTING_KEYS.KIDS_MODE_PIN_HASH, await bcrypt.hash(PIN, 4));
});

beforeEach(() => {
  // Only Date is faked: bcryptjs schedules its work with real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T12:00:00Z"));
  resetKidsPinLimiter();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("checkKidsModePin", () => {
  it("accepts the right PIN and rejects a wrong one", async () => {
    expect(await checkKidsModePin(PIN, "u|a")).toEqual({ status: "ok" });
    expect(await checkKidsModePin(WRONG, "u|a")).toEqual({ status: "invalid" });
  });

  it("locks one device after 5 wrong attempts, even against the right PIN", async () => {
    await fail("u|tablet", PIN_LIMITS.device.maxFailures);
    expect(await checkKidsModePin(PIN, "u|tablet")).toEqual({ status: "locked", retryAfterSeconds: 300 });
  });

  it("does not lock other devices on the same shared login", async () => {
    await fail("kiosk|tablet", PIN_LIMITS.device.maxFailures);
    expect((await checkKidsModePin(PIN, "kiosk|phone")).status).toBe("ok");
  });

  it("unlocks once the lockout expires", async () => {
    await fail("u|a", 5);
    advance(5 * 60_000 - 1000);
    expect((await checkKidsModePin(PIN, "u|a")).status).toBe("locked");
    advance(1000);
    expect((await checkKidsModePin(PIN, "u|a")).status).toBe("ok");
  });

  it("doubles the device lockout each time it re-locks", async () => {
    await fail("u|a", 5);
    advance(5 * 60_000);
    await fail("u|a", 5);
    expect(await checkKidsModePin(PIN, "u|a")).toEqual({ status: "locked", retryAfterSeconds: 600 });
  });

  it("caps the device lockout at one hour", async () => {
    for (let i = 0; i < 6; i++) {
      await fail("u|a", 5);
      const r = await checkKidsModePin(PIN, "u|a");
      if (r.status !== "locked") throw new Error("expected a lockout");
      advance(r.retryAfterSeconds * 1000);
    }
    await fail("u|a", 5);
    expect(await checkKidsModePin(PIN, "u|a")).toEqual({ status: "locked", retryAfterSeconds: 3600 });
  });

  it("forgets wrong attempts older than the window", async () => {
    await fail("u|a", 4);
    advance(PIN_LIMITS.windowMs);
    await fail("u|a", 4);
    expect((await checkKidsModePin(PIN, "u|a")).status).toBe("ok");
  });

  it("clears the device's count on a correct PIN", async () => {
    await fail("u|a", 4);
    expect((await checkKidsModePin(PIN, "u|a")).status).toBe("ok");
    await fail("u|a", 4);
    expect((await checkKidsModePin(PIN, "u|a")).status).toBe("ok");
  });

  it("locks the whole household after 20 wrong attempts across devices", async () => {
    // Five devices each stay under their own limit…
    for (const d of ["a", "b", "c", "d", "e"]) await fail(`u|${d}`, 4);
    // …but together they lock out a device that never guessed at all.
    expect(await checkKidsModePin(PIN, "u|fresh")).toEqual({ status: "locked", retryAfterSeconds: 900 });
  });

  it("doubles the household lockout and holds it at the 24h cap", async () => {
    const seen: number[] = [];
    for (let i = 0; i < 10; i++) {
      await failHousehold();
      const secs = await householdLockSeconds();
      seen.push(secs);
      advance(secs * 1000);
    }
    expect(seen).toEqual([900, 1800, 3600, 7200, 14400, 28800, 57600, 86400, 86400, 86400]);
  });

  it("forgets household lockout history after a full day idle past the lockout", async () => {
    await failHousehold();
    advance((await householdLockSeconds()) * 1000);
    advance(PIN_LIMITS.historyResetMs - 1000);
    await failHousehold();
    expect(await householdLockSeconds()).toBe(1800); // still escalated
    advance(1800 * 1000 + PIN_LIMITS.historyResetMs);
    await failHousehold();
    expect(await householdLockSeconds()).toBe(900); // history decayed
  });

  it("keeps household escalation across a parent's correct PIN", async () => {
    await failHousehold();
    advance((await householdLockSeconds()) * 1000);
    expect((await checkKidsModePin(PIN, "u|parent")).status).toBe("ok");
    await failHousehold();
    expect(await householdLockSeconds()).toBe(1800);
  });

  it("never lets a correct PIN be the attempt that locks the household", async () => {
    for (let d = 0; d < 4; d++) await fail(`u|n${d}`, 4);
    await fail("u|n4", 3); // 19 household failures
    expect((await checkKidsModePin(PIN, "u|parent")).status).toBe("ok");
    expect((await checkKidsModePin(PIN, "u|other")).status).toBe("ok");
    // …and it didn't count as a lockout step either.
    await failHousehold();
    expect(await householdLockSeconds()).toBe(900);
  });

  it("does not let a burst of parallel guesses slip past the lock", async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, () => checkKidsModePin(WRONG, "u|burst")),
    );
    expect(results.filter((r) => r.status === "invalid")).toHaveLength(PIN_LIMITS.device.maxFailures);
    expect(results.filter((r) => r.status === "locked")).toHaveLength(12 - PIN_LIMITS.device.maxFailures);
  });

  it("is cleared by resetKidsPinLimiter (setting a new PIN)", async () => {
    for (const d of ["a", "b", "c", "d", "e"]) await fail(`u|${d}`, 4);
    resetKidsPinLimiter();
    expect((await checkKidsModePin(PIN, "u|a")).status).toBe("ok");
  });

  describe("with no PIN configured", () => {
    let savedHash: string | undefined;
    beforeEach(async () => {
      const row = await db.query.settings.findFirst({ where: eq(settings.key, SETTING_KEYS.KIDS_MODE_PIN_HASH) });
      savedHash = row?.value ?? undefined;
      await db.delete(settings).where(eq(settings.key, SETTING_KEYS.KIDS_MODE_PIN_HASH));
    });
    afterEach(async () => {
      if (savedHash) await setSetting(SETTING_KEYS.KIDS_MODE_PIN_HASH, savedHash);
    });

    it("rejects every PIN and still counts the attempts", async () => {
      for (let i = 0; i < 5; i++) {
        expect((await checkKidsModePin(PIN, "u|a")).status).toBe("invalid");
      }
      expect((await checkKidsModePin(PIN, "u|a")).status).toBe("locked");
    });
  });
});

describe("pinAttemptKey", () => {
  it("keys by login plus the first forwarded address", () => {
    const h = new Headers({ "x-forwarded-for": "192.168.1.20, 10.0.0.1" });
    expect(pinAttemptKey("user-1", h)).toBe("user-1|192.168.1.20");
  });

  it("falls back to x-real-ip, then to the login alone", () => {
    expect(pinAttemptKey("user-1", new Headers({ "x-real-ip": "192.168.1.30" }))).toBe("user-1|192.168.1.30");
    expect(pinAttemptKey("user-1", new Headers())).toBe("user-1|unknown");
  });
});

describe("pinLockedResponse", () => {
  it("returns a 429 PIN_LOCKED envelope with Retry-After", async () => {
    const res = pinLockedResponse(61);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("61");
    const body = await res.json();
    expect(body.data).toBeNull();
    expect(body.error.code).toBe("PIN_LOCKED");
    expect(body.error.message).toContain("2 minutes");
  });
});

describe("POST /api/auth/verify-pin", () => {
  const userId = randomUUID();
  let token: string;

  beforeAll(async () => {
    await db.insert(users).values({
      id: userId,
      name: "Kiosk",
      username: `kiosk-${userId}`,
      passwordHash: "x",
      role: "admin",
    });
    token = await signAccessToken(userId);
  });

  const rewardId = randomUUID();

  beforeAll(async () => {
    await db.insert(rewards).values({ id: rewardId, name: "Movie night", costType: "points", cost: 10 });
  });

  afterAll(async () => {
    await db.delete(rewards).where(eq(rewards.id, rewardId));
    await db.delete(users).where(eq(users.id, userId));
  });

  function post(url: string, body: unknown, ip: string) {
    return new NextRequest(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    });
  }

  it("shares one lockout across verify-pin and redeem, and a new PIN clears it", async () => {
    vi.useRealTimers();
    for (let i = 0; i < 5; i++) await call(WRONG, "192.168.1.60");

    const redeem = await redeemRoute(
      post(`http://localhost/api/rewards/${rewardId}/redeem`, { memberId: randomUUID(), pin: PIN }, "192.168.1.60"),
      { params: Promise.resolve({ id: rewardId }) },
    );
    expect(redeem.status).toBe(429);
    expect(Number(redeem.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await redeem.json()).error.code).toBe("PIN_LOCKED");

    const setPin = await setPinRoute(post("http://localhost/api/settings/kids-pin", { pin: PIN }, "192.168.1.60"));
    expect(setPin.status).toBe(200);

    const after = await call(PIN, "192.168.1.60");
    expect(after.status).toBe(200);
    expect((await after.json()).data).toEqual({ valid: true });
  });

  function call(pin: string, ip: string) {
    return verifyPinRoute(
      new NextRequest("http://localhost/api/auth/verify-pin", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ pin }),
      }),
    );
  }

  it("answers valid: false for a wrong PIN, then 429 once the device is locked", async () => {
    // signAccessToken's expiry is checked against the real clock by jose, so
    // keep real time for the route test.
    vi.useRealTimers();
    for (let i = 0; i < 5; i++) {
      const res = await call(WRONG, "192.168.1.50");
      expect(res.status).toBe(200);
      expect((await res.json()).data).toEqual({ valid: false });
    }
    const locked = await call(PIN, "192.168.1.50");
    expect(locked.status).toBe(429);
    expect((await locked.json()).error.code).toBe("PIN_LOCKED");

    const other = await call(PIN, "192.168.1.51");
    expect(other.status).toBe(200);
    expect((await other.json()).data).toEqual({ valid: true });
  });
});
