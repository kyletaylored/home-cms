import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  users,
  chores,
  choreCompletions,
  familyMembers,
  notifications,
} from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { createFamilyMember } from "@/test/fixtures";
import { POST } from "./route";

const suffix = () => randomUUID().slice(0, 8);

/** A login (users row) plus the family member it is linked to. Role decides who gets notified. */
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

async function createChore(overrides: Partial<typeof chores.$inferInsert> = {}) {
  const id = randomUUID();
  await db.insert(chores).values({
    id,
    name: `Chore ${suffix()}`,
    pointsValue: 5,
    currencyValueCents: null,
    active: 1,
    ...overrides,
  });
  return id;
}

async function setRewardPreference(memberId: string, rewardPreference: "points" | "currency") {
  await db.update(familyMembers).set({ rewardPreference }).where(eq(familyMembers.id, memberId));
}

function request(id: string, body: unknown, token?: string, raw?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest(`http://localhost/api/chores/${id}/complete`, {
    method: "POST",
    headers,
    body: raw ?? JSON.stringify(body),
  });
}

async function complete(id: string, body: unknown, token?: string, raw?: string) {
  const res = await POST(request(id, body, token, raw), { params: Promise.resolve({ id }) });
  return { status: res.status, json: await res.json() };
}

async function completionsFor(choreId: string) {
  return db.select().from(choreCompletions).where(eq(choreCompletions.choreId, choreId));
}

describe("POST /api/chores/[id]/complete", () => {
  describe("happy path", () => {
    it("records a points completion and returns 201 with the snapshotted reward", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: 7 });

      const { status, json } = await complete(choreId, { memberId: kid }, login.token);

      expect(status).toBe(201);
      expect(json.error).toBeNull();
      expect(json.data).toMatchObject({
        choreId,
        completedByMemberId: kid,
        rewardType: "points",
        rewardAmount: 7,
      });
      const rows = await completionsFor(choreId);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.completedByMemberId).toBe(kid);
    });

    it("pays currency when the completing member prefers currency and the chore offers it", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await setRewardPreference(kid, "currency");
      const choreId = await createChore({ pointsValue: 7, currencyValueCents: 250 });

      const { status, json } = await complete(choreId, { memberId: kid }, login.token);

      expect(status).toBe(201);
      expect(json.data).toMatchObject({ rewardType: "currency", rewardAmount: 250 });
    });

    it("defaults completedOn to today and keeps an explicit completedOn", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();

      const today = await complete(choreId, { memberId: kid }, login.token);
      expect(today.json.data.completedOn).toBe(new Date().toISOString().slice(0, 10));

      const past = await complete(
        choreId,
        { memberId: kid, completedOn: "2025-03-04" },
        login.token,
      );
      expect(past.status).toBe(201);
      expect(past.json.data.completedOn).toBe("2025-03-04");
    });

    it("completes immediately with no approval step and no PIN", async () => {
      // Chore completion is self-service (same tier as meal ratings): a plain
      // household_member session is enough, and the result is final at 201.
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();

      const { status, json } = await complete(choreId, { memberId: kid }, login.token);

      expect(status).toBe(201);
      expect(json.data.id).toEqual(expect.any(String));
      expect(json.data).not.toHaveProperty("status");
      expect(json.data).not.toHaveProperty("pin");
    });

    it("notifies managers and admins, but not the member who did the chore", async () => {
      const manager = await createLogin("family_manager");
      const admin = await createLogin("admin");
      const member = await createLogin("household_member");
      const choreId = await createChore({ name: `Dishes ${suffix()}` });

      const { status, json } = await complete(choreId, { memberId: member.memberId }, member.token);
      expect(status).toBe(201);

      const sent = await db
        .select()
        .from(notifications)
        .where(eq(notifications.sourceId, json.data.id));
      const recipients = sent.map((n) => n.memberId).sort();
      expect(recipients).toEqual([admin.memberId, manager.memberId].sort());
      expect(sent.every((n) => n.type === "chore_completed")).toBe(true);
      expect(sent.every((n) => n.linkHref === "/chores")).toBe(true);
    });

    it("lets a manager complete their own chore without notifying themselves", async () => {
      const manager = await createLogin("family_manager");
      const choreId = await createChore();

      const { status, json } = await complete(choreId, { memberId: manager.memberId }, manager.token);
      expect(status).toBe(201);

      const sent = await db
        .select()
        .from(notifications)
        .where(eq(notifications.sourceId, json.data.id));
      expect(sent.map((n) => n.memberId)).not.toContain(manager.memberId);
    });
  });

  describe("validation", () => {
    it("rejects a body without memberId with 400 and writes nothing", async () => {
      const login = await createLogin("household_member");
      const choreId = await createChore();

      const { status, json } = await complete(choreId, {}, login.token);

      expect(status).toBe(400);
      expect(json.data).toBeNull();
      expect(json.error.code).toBe("VALIDATION_ERROR");
      expect(await completionsFor(choreId)).toHaveLength(0);
    });

    it("rejects a body that is not JSON with 400", async () => {
      const login = await createLogin("household_member");
      const choreId = await createChore();

      const { status, json } = await complete(choreId, null, login.token, "{not json");

      expect(status).toBe(400);
      expect(json.error.code).toBe("VALIDATION_ERROR");
    });

    it("rejects a memberId that is not a string", async () => {
      const login = await createLogin("household_member");
      const choreId = await createChore();

      const { status } = await complete(choreId, { memberId: 42 }, login.token);

      expect(status).toBe(400);
    });

    // Finding 23: completedOn used to be any string.
    it("rejects a completedOn that is not an ISO date", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();

      const { status } = await complete(
        choreId,
        { memberId: kid, completedOn: "not-a-date" },
        login.token,
      );

      expect(status).toBe(400);
    });

    it("rejects a well-formed but impossible completedOn", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();

      const { status } = await complete(choreId, { memberId: kid, completedOn: "2026-02-30" }, login.token);

      expect(status).toBe(400);
    });
  });

  describe("auth", () => {
    it("returns 401 with no token and records nothing", async () => {
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();

      const { status, json } = await complete(choreId, { memberId: kid });

      expect(status).toBe(401);
      expect(json.error.code).toBe("UNAUTHORIZED");
      expect(await completionsFor(choreId)).toHaveLength(0);
    });

    it("returns 401 for a malformed or tampered token", async () => {
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();

      const { status, json } = await complete(choreId, { memberId: kid }, "not.a.jwt");

      expect(status).toBe(401);
      expect(json.error.message).toBe("Invalid token");
      expect(await completionsFor(choreId)).toHaveLength(0);
    });

    it("returns 401 when the token's user no longer exists", async () => {
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();
      const ghostToken = await signAccessToken(randomUUID());

      const { status, json } = await complete(choreId, { memberId: kid }, ghostToken);

      expect(status).toBe(401);
      expect(json.error.message).toBe("User not found");
    });
  });

  describe("not found", () => {
    it("returns 404 for an unknown chore id", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const missing = randomUUID();

      const { status, json } = await complete(missing, { memberId: kid }, login.token);

      expect(status).toBe(404);
      expect(json.error.code).toBe("NOT_FOUND");
      expect(await completionsFor(missing)).toHaveLength(0);
    });

    it("returns 404 for an unknown memberId and records nothing", async () => {
      const login = await createLogin("household_member");
      const choreId = await createChore();

      const { status, json } = await complete(choreId, { memberId: randomUUID() }, login.token);

      expect(status).toBe(404);
      expect(json.error.message).toBe("Family member not found");
      expect(await completionsFor(choreId)).toHaveLength(0);
    });
  });

  describe("business rules", () => {
    it("refuses an archived chore with 400 and records nothing", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ active: 0 });

      const { status, json } = await complete(choreId, { memberId: kid }, login.token);

      expect(status).toBe(400);
      expect(json.error.message).toBe("This chore is archived");
      expect(await completionsFor(choreId)).toHaveLength(0);
    });

    it("pays points to a currency-preferring member when the chore only offers points", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await setRewardPreference(kid, "currency");
      const choreId = await createChore({ pointsValue: 3, currencyValueCents: null });

      const { json } = await complete(choreId, { memberId: kid }, login.token);

      expect(json.data).toMatchObject({ rewardType: "points", rewardAmount: 3 });
    });

    it("pays currency to a points-preferring member when the chore only offers currency", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: null, currencyValueCents: 100 });

      const { json } = await complete(choreId, { memberId: kid }, login.token);

      expect(json.data).toMatchObject({ rewardType: "currency", rewardAmount: 100 });
    });

    it("keeps the reward snapshot when the chore value changes later", async () => {
      const login = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: 5 });

      const { json } = await complete(choreId, { memberId: kid }, login.token);
      await db.update(chores).set({ pointsValue: 50 }).where(eq(chores.id, choreId));

      const [row] = await db
        .select()
        .from(choreCompletions)
        .where(eq(choreCompletions.id, json.data.id));
      expect(row!.rewardAmount).toBe(5);
    });
  });
});
