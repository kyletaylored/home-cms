import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  users,
  chores,
  choreAssignments,
  choreCompletions,
  bankTransactions,
  familyMembers,
  notifications,
} from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { getBalance } from "@/lib/chores/getBalance";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { createFamilyMember } from "@/test/fixtures";
import { POST as completePost } from "../../complete/route";
import { DELETE } from "./route";

const suffix = () => randomUUID().slice(0, 8);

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
    name: `Member ${suffix()}`,
    isKid: role === "household_member" ? 1 : 0,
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

async function completeChore(choreId: string, memberId: string, token: string) {
  const req = new NextRequest(`http://localhost/api/chores/${choreId}/complete`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ memberId }),
  });
  const res = await completePost(req, { params: Promise.resolve({ id: choreId }) });
  const json = (await res.json()) as { data: { id: string; rewardType: string; rewardAmount: number } };
  expect(res.status).toBe(201);
  return json.data;
}

async function undoCompletion(choreId: string, completionId: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const req = new NextRequest(`http://localhost/api/chores/${choreId}/completions/${completionId}`, {
    method: "DELETE",
    headers,
  });
  const res = await DELETE(req, {
    params: Promise.resolve({ id: choreId, completionId }),
  });
  return { status: res.status, json: await res.json() };
}

describe("DELETE /api/chores/[id]/completions/[completionId]", () => {
  describe("balance and side-effect reversal", () => {
    it("reverses earned points and deletes completion notifications", async () => {
      const manager = await createLogin("family_manager");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: 7 });

      const before = await getBalance(kid);
      const completion = await completeChore(choreId, kid, manager.token);

      expect((await getBalance(kid)).points).toBe(before.points + 7);
      const sentBefore = await db
        .select()
        .from(notifications)
        .where(eq(notifications.sourceId, completion.id));
      expect(sentBefore.length).toBeGreaterThan(0);

      const { status, json } = await undoCompletion(choreId, completion.id, manager.token);
      expect(status).toBe(200);
      expect(json.error).toBeNull();

      const after = await getBalance(kid);
      expect(after).toEqual(before);

      const rows = await db
        .select()
        .from(choreCompletions)
        .where(eq(choreCompletions.id, completion.id));
      expect(rows).toHaveLength(0);

      const sentAfter = await db
        .select()
        .from(notifications)
        .where(eq(notifications.sourceId, completion.id));
      expect(sentAfter).toHaveLength(0);
    });

    it("reverses earned currency (cash)", async () => {
      const manager = await createLogin("family_manager");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      await db
        .update(familyMembers)
        .set({ rewardPreference: "currency" })
        .where(eq(familyMembers.id, kid));
      const choreId = await createChore({ pointsValue: null, currencyValueCents: 250 });

      const before = await getBalance(kid);
      const completion = await completeChore(choreId, kid, manager.token);

      expect((await getBalance(kid)).currencyCents).toBe(before.currencyCents + 250);

      const { status } = await undoCompletion(choreId, completion.id, manager.token);
      expect(status).toBe(200);

      const after = await getBalance(kid);
      expect(after).toEqual(before);
    });

    it("recomputes balance cleanly when other completions and bank transactions exist", async () => {
      const manager = await createLogin("family_manager");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: 5 });

      const first = await completeChore(choreId, kid, manager.token);
      const second = await completeChore(choreId, kid, manager.token);
      await db.insert(bankTransactions).values({
        id: randomUUID(),
        memberId: kid,
        currency: "points",
        amount: -3,
        transactionType: "redemption",
        rewardId: null,
        note: null,
        recordedByMemberId: manager.memberId,
      });

      expect((await getBalance(kid)).points).toBe(7); // 5 + 5 - 3

      const { status } = await undoCompletion(choreId, second.id, manager.token);
      expect(status).toBe(200);
      expect((await getBalance(kid)).points).toBe(2); // 5 - 3

      const remaining = await db
        .select()
        .from(choreCompletions)
        .where(eq(choreCompletions.id, first.id));
      expect(remaining).toHaveLength(1);
    });

    it("updates getChoreBoard done state and completionId after undo", async () => {
      const manager = await createLogin("family_manager");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: 4 });
      await db.insert(choreAssignments).values({
        id: randomUUID(),
        choreId,
        memberId: kid,
        recurrence: "daily",
        active: 1,
      });

      const beforeBoard = await getChoreBoard();
      const beforeItem = beforeBoard.find((i) => i.chore.id === choreId && i.memberId === kid);
      expect(beforeItem?.done).toBe(false);
      expect(beforeItem?.completionId).toBeNull();

      const completion = await completeChore(choreId, kid, manager.token);
      const doneBoard = await getChoreBoard();
      const doneItem = doneBoard.find((i) => i.chore.id === choreId && i.memberId === kid);
      expect(doneItem?.done).toBe(true);
      expect(doneItem?.completionId).toBe(completion.id);
      expect(doneItem?.completedByMemberId).toBe(kid);

      await undoCompletion(choreId, completion.id, manager.token);
      const undoneBoard = await getChoreBoard();
      const undoneItem = undoneBoard.find((i) => i.chore.id === choreId && i.memberId === kid);
      expect(undoneItem?.done).toBe(false);
      expect(undoneItem?.completionId).toBeNull();
    });

    it("handles concurrent/double undo safely with 404", async () => {
      const manager = await createLogin("family_manager");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: 6 });
      const completion = await completeChore(choreId, kid, manager.token);

      const first = await undoCompletion(choreId, completion.id, manager.token);
      const second = await undoCompletion(choreId, completion.id, manager.token);

      expect(first.status).toBe(200);
      expect(second.status).toBe(404);
      expect(second.json.error.code).toBe("NOT_FOUND");
      expect((await getBalance(kid)).points).toBe(0);
    });

    it("returns 404 when choreId does not match the completionId", async () => {
      const manager = await createLogin("family_manager");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreA = await createChore({ pointsValue: 5 });
      const choreB = await createChore({ pointsValue: 5 });
      const completion = await completeChore(choreA, kid, manager.token);

      const { status } = await undoCompletion(choreB, completion.id, manager.token);
      expect(status).toBe(404);
      expect((await getBalance(kid)).points).toBe(5);
    });
  });

  describe("auth and permissions", () => {
    it("returns 401 when unauthenticated", async () => {
      const manager = await createLogin("family_manager");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore();
      const completion = await completeChore(choreId, kid, manager.token);

      const { status, json } = await undoCompletion(choreId, completion.id);
      expect(status).toBe(401);
      expect(json.error.code).toBe("UNAUTHORIZED");
      expect((await getBalance(kid)).points).toBe(5);
    });

    it("allows a household_member to undo their own completion", async () => {
      const member = await createLogin("household_member");
      const choreId = await createChore({ pointsValue: 3 });
      const completion = await completeChore(choreId, member.memberId, member.token);

      const { status } = await undoCompletion(choreId, completion.id, member.token);
      expect(status).toBe(200);
      expect((await getBalance(member.memberId)).points).toBe(0);
    });

    it("allows a shared household_member session to undo a non-login kid profile completion", async () => {
      const kiosk = await createLogin("household_member");
      const kid = await createFamilyMember(`Kid ${suffix()}`, 1);
      const choreId = await createChore({ pointsValue: 8 });
      const completion = await completeChore(choreId, kid, kiosk.token);

      const { status } = await undoCompletion(choreId, completion.id, kiosk.token);
      expect(status).toBe(200);
      expect((await getBalance(kid)).points).toBe(0);
    });

    it("forbids a household_member from undoing another login-linked member's completion", async () => {
      const memberA = await createLogin("household_member");
      const memberB = await createLogin("household_member");
      const choreId = await createChore({ pointsValue: 5 });
      const completion = await completeChore(choreId, memberB.memberId, memberB.token);

      const { status, json } = await undoCompletion(choreId, completion.id, memberA.token);
      expect(status).toBe(403);
      expect(json.error.code).toBe("FORBIDDEN");
      expect((await getBalance(memberB.memberId)).points).toBe(5);
    });

    it("forbids a household_member from undoing an orphaned completion", async () => {
      const member = await createLogin("household_member");
      const choreId = await createChore({ pointsValue: 5 });
      const completionId = randomUUID();
      await db.insert(choreCompletions).values({
        id: completionId,
        choreId,
        completedByMemberId: null,
        completedOn: new Date().toISOString().slice(0, 10),
        rewardType: "points",
        rewardAmount: 5,
      });

      const { status } = await undoCompletion(choreId, completionId, member.token);
      expect(status).toBe(403);
    });

    it("allows a family_manager and admin to undo another login-linked member's completion", async () => {
      const member = await createLogin("household_member");
      const manager = await createLogin("family_manager");
      const admin = await createLogin("admin");
      const choreId = await createChore({ pointsValue: 5 });

      const c1 = await completeChore(choreId, member.memberId, member.token);
      const c2 = await completeChore(choreId, member.memberId, member.token);

      expect((await undoCompletion(choreId, c1.id, manager.token)).status).toBe(200);
      expect((await undoCompletion(choreId, c2.id, admin.token)).status).toBe(200);
      expect((await getBalance(member.memberId)).points).toBe(0);
    });
  });
});
