import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  users,
  rewards,
  chores,
  choreCompletions,
  familyMembers,
  bankTransactions,
  notifications,
  settings,
  SETTING_KEYS,
} from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { getBalance } from "@/lib/chores/getBalance";
import { createFamilyMember, setSettingRaw } from "@/test/fixtures";
import { POST } from "./route";

const suffix = () => randomUUID().slice(0, 8);
const PIN = "4821";
const WRONG_PIN = "0000";

/** Real bcrypt hash, the same way the kids-pin settings route stores it. */
async function configurePin(pin: string | null) {
  if (pin === null) {
    await db.delete(settings).where(eq(settings.key, SETTING_KEYS.KIDS_MODE_PIN_HASH));
    return;
  }
  await setSettingRaw(SETTING_KEYS.KIDS_MODE_PIN_HASH, await bcrypt.hash(pin, 4));
}

async function createLogin(role: "admin" | "family_manager" | "household_member") {
  const userId = randomUUID();
  await db.insert(users).values({
    id: userId,
    name: `User ${suffix()}`,
    username: `user-${suffix()}`,
    passwordHash: "not-a-real-hash",
    role,
  });
  const memberId = randomUUID();
  await db.insert(familyMembers).values({
    id: memberId,
    name: `Parent ${suffix()}`,
    isKid: 0,
    avatarColor: "#000000",
    userId,
  });
  return { userId, memberId, token: await signAccessToken(userId) };
}

async function createReward(overrides: Partial<typeof rewards.$inferInsert> = {}) {
  const id = randomUUID();
  await db.insert(rewards).values({
    id,
    name: `Reward ${suffix()}`,
    costType: "points",
    cost: 10,
    active: 1,
    ...overrides,
  });
  return id;
}

/** Earns points or currency for a member by inserting a completion row (what the complete route writes). */
async function earn(memberId: string, rewardType: "points" | "currency", amount: number) {
  const choreId = randomUUID();
  await db.insert(chores).values({
    id: choreId,
    name: `Chore ${suffix()}`,
    pointsValue: rewardType === "points" ? amount : null,
    currencyValueCents: rewardType === "currency" ? amount : null,
  });
  await db.insert(choreCompletions).values({
    id: randomUUID(),
    choreId,
    completedByMemberId: memberId,
    completedOn: new Date().toISOString().slice(0, 10),
    rewardType,
    rewardAmount: amount,
  });
}

function request(id: string, body: unknown, token?: string, raw?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest(`http://localhost/api/rewards/${id}/redeem`, {
    method: "POST",
    headers,
    body: raw ?? JSON.stringify(body),
  });
}

async function redeem(id: string, body: unknown, token?: string, raw?: string) {
  const res = await POST(request(id, body, token, raw), { params: Promise.resolve({ id }) });
  return { status: res.status, json: await res.json() };
}

async function transactionsFor(memberId: string) {
  return db.select().from(bankTransactions).where(eq(bankTransactions.memberId, memberId));
}

describe("POST /api/rewards/[id]/redeem", () => {
  beforeEach(async () => {
    await configurePin(PIN);
  });

  afterAll(async () => {
    await configurePin(null);
  });

  describe("happy path", () => {
    it("redeems a points reward with the correct PIN and returns 201 with a negative transaction", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 25);
      const rewardId = await createReward({ cost: 10, costType: "points" });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(201);
      expect(json.error).toBeNull();
      expect(json.data).toMatchObject({
        memberId: kid,
        currency: "points",
        amount: -10,
        transactionType: "redemption",
        rewardId,
      });
      expect((await getBalance(kid)).points).toBe(15);
    });

    it("redeems a currency reward against the currency balance", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "currency", 2000);
      const rewardId = await createReward({ cost: 500, costType: "currency" });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(201);
      expect(json.data).toMatchObject({ currency: "currency", amount: -500 });
      expect((await getBalance(kid)).currencyCents).toBe(1500);
    });

    it("leaves the other currency's balance alone", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 20);
      await earn(kid, "currency", 900);
      const rewardId = await createReward({ cost: 8, costType: "points" });

      await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      const balance = await getBalance(kid);
      expect(balance.points).toBe(12);
      expect(balance.currencyCents).toBe(900);
    });

    it("records the redeeming parent's family member as recordedByMemberId", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 5 });

      const { json } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(json.data.recordedByMemberId).toBe(login.memberId);
    });

    it("notifies the redeeming kid with a reward_redeemed notification linked to the transaction", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ name: "Movie Night", cost: 5 });

      const { json } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      const [note] = await db
        .select()
        .from(notifications)
        .where(and(eq(notifications.memberId, kid), eq(notifications.sourceId, json.data.id)));
      expect(note).toMatchObject({
        type: "reward_redeemed",
        title: 'You redeemed "Movie Night"',
        linkHref: "/rewards",
        sourceType: "bank_transaction",
      });
    });

    it("lets a household_member session redeem when the PIN is correct", async () => {
      // The PIN, not the role, is the gate: any signed-in session that knows it can cash out.
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 5 });

      const { status } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(201);
    });
  });

  describe("concurrency", () => {
    // Finding 24. A smoke test only: in one test process the two requests don't interleave between the balance
    // check and the insert, so this passed before the fix too. lib/chores/balance-lock.test.ts proves the lock.
    it("lets only one of two simultaneous redemptions through when the balance covers one", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 10, costType: "points" });

      const results = await Promise.all([
        redeem(rewardId, { memberId: kid, pin: PIN }, login.token),
        redeem(rewardId, { memberId: kid, pin: PIN }, login.token),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
      expect((await getBalance(kid)).points).toBe(0);
    });
  });

  describe("validation", () => {
    it("rejects a body without a pin with 400 and writes nothing", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { memberId: kid }, login.token);

      expect(status).toBe(400);
      expect(json.error.code).toBe("VALIDATION_ERROR");
      expect(await transactionsFor(kid)).toHaveLength(0);
    });

    it("rejects an empty pin with 400", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const rewardId = await createReward({ cost: 5 });

      const { status } = await redeem(rewardId, { memberId: kid, pin: "" }, login.token);

      expect(status).toBe(400);
    });

    it("rejects a body without memberId with 400", async () => {
      const login = await createLogin("admin");
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { pin: PIN }, login.token);

      expect(status).toBe(400);
      expect(json.error.code).toBe("VALIDATION_ERROR");
    });

    it("rejects a body that is not JSON with 400", async () => {
      const login = await createLogin("admin");
      const rewardId = await createReward({ cost: 5 });

      const { status } = await redeem(rewardId, null, login.token, "{oops");

      expect(status).toBe(400);
    });
  });

  describe("auth", () => {
    it("returns 401 with no token and writes no transaction", async () => {
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: PIN });

      expect(status).toBe(401);
      expect(json.error.code).toBe("UNAUTHORIZED");
      expect(await transactionsFor(kid)).toHaveLength(0);
    });

    it("returns 401 for an invalid token even when the PIN is correct", async () => {
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: PIN }, "garbage.token.value");

      expect(status).toBe(401);
      expect(json.error.message).toBe("Invalid token");
      expect(await transactionsFor(kid)).toHaveLength(0);
    });
  });

  describe("PIN rules", () => {
    it("returns 403 for a wrong PIN and writes no transaction", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: WRONG_PIN }, login.token);

      expect(status).toBe(403);
      expect(json.error).toEqual({ code: "FORBIDDEN", message: "Incorrect PIN" });
      expect(await transactionsFor(kid)).toHaveLength(0);
      expect((await getBalance(kid)).points).toBe(10);
    });

    it("returns the same 403 when no PIN has been configured, without revealing that", async () => {
      await configurePin(null);
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(403);
      expect(json.error.message).toBe("Incorrect PIN");
      expect(await transactionsFor(kid)).toHaveLength(0);
    });

    it("checks the PIN before looking up the member, so a bad PIN never reveals member ids", async () => {
      const login = await createLogin("admin");
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { memberId: randomUUID(), pin: WRONG_PIN }, login.token);

      expect(status).toBe(403);
      expect(json.error.message).toBe("Incorrect PIN");
    });
  });

  describe("PIN before lookup", () => {
    it("returns 403, not 404, for a wrong PIN on a nonexistent reward id", async () => {
      const login = await createLogin("admin");
      const { status, json } = await redeem(randomUUID(), { memberId: randomUUID(), pin: WRONG_PIN }, login.token);
      expect(status).toBe(403);
      expect(json.error.message).toBe("Incorrect PIN");
    });

    it("returns 403, not 400, for a wrong PIN on a retired reward", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const rewardId = await createReward({ active: 0 });
      const { status } = await redeem(rewardId, { memberId: kid, pin: WRONG_PIN }, login.token);
      expect(status).toBe(403);
    });
  });

  describe("not found", () => {
    it("returns 404 for an unknown reward id", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const missing = randomUUID();

      const { status, json } = await redeem(missing, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(404);
      expect(json.error).toEqual({ code: "NOT_FOUND", message: "Reward not found" });
    });

    it("returns 404 for an unknown memberId once the PIN is accepted", async () => {
      const login = await createLogin("admin");
      const rewardId = await createReward({ cost: 5 });

      const { status, json } = await redeem(rewardId, { memberId: randomUUID(), pin: PIN }, login.token);

      expect(status).toBe(404);
      expect(json.error.message).toBe("Family member not found");
    });
  });

  describe("business rules", () => {
    it("returns 400 with insufficient points and writes no transaction", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 4);
      const rewardId = await createReward({ cost: 5, costType: "points" });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(400);
      expect(json.error.message).toBe("Not enough balance for this reward");
      expect(await transactionsFor(kid)).toHaveLength(0);
      expect((await getBalance(kid)).points).toBe(4);
    });

    it("allows a redemption that spends the balance down to exactly zero", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 5);
      const rewardId = await createReward({ cost: 5, costType: "points" });

      const { status } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(201);
      expect((await getBalance(kid)).points).toBe(0);
    });

    it("refuses a second redemption once the first has used up the balance", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 10);
      const rewardId = await createReward({ cost: 6, costType: "points" });

      expect((await redeem(rewardId, { memberId: kid, pin: PIN }, login.token)).status).toBe(201);
      const second = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(second.status).toBe(400);
      expect(await transactionsFor(kid)).toHaveLength(1);
      expect((await getBalance(kid)).points).toBe(4);
    });

    it("checks the right currency: a points reward is not payable from a currency balance", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "currency", 5000);
      const rewardId = await createReward({ cost: 5, costType: "points" });

      const { status } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(400);
    });

    it("returns 400 for a retired reward even if the member can afford it", async () => {
      const login = await createLogin("admin");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await earn(kid, "points", 50);
      const rewardId = await createReward({ cost: 5, active: 0 });

      const { status, json } = await redeem(rewardId, { memberId: kid, pin: PIN }, login.token);

      expect(status).toBe(400);
      expect(json.error.message).toBe("This reward is retired");
      expect(await transactionsFor(kid)).toHaveLength(0);
    });
  });
});
