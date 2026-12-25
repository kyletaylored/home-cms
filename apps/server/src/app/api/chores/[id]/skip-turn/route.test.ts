import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, chores, choreAssignments, choreCompletions, familyMembers } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { getBalance } from "@/lib/chores/getBalance";
import { createFamilyMember } from "@/test/fixtures";
import { POST as skipTurnPost } from "./route";
import { POST as completePost } from "../complete/route";
import { DELETE as undoDelete } from "../completions/[completionId]/route";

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

async function createRotatingChore(
  memberIds: string[],
  rotationMode: "none" | "per_completion" | "weekly" = "per_completion",
) {
  const choreId = randomUUID();
  await db.insert(chores).values({
    id: choreId,
    name: `Dishes ${suffix()}`,
    pointsValue: 10,
    currencyValueCents: null,
    rotationMode,
    rotationIndex: 0,
    rotationAnchorDate: new Date().toISOString().slice(0, 10),
    active: 1,
  });
  for (let i = 0; i < memberIds.length; i++) {
    await db.insert(choreAssignments).values({
      id: randomUUID(),
      choreId,
      memberId: memberIds[i]!,
      recurrence: "daily",
      turnOrder: i,
      active: 1,
    });
  }
  return choreId;
}

async function callSkipTurn(choreId: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const req = new NextRequest(`http://localhost/api/chores/${choreId}/skip-turn`, {
    method: "POST",
    headers,
  });
  const res = await skipTurnPost(req, { params: Promise.resolve({ id: choreId }) });
  return { status: res.status, json: await res.json() };
}

async function callComplete(choreId: string, memberId: string, token: string) {
  const req = new NextRequest(`http://localhost/api/chores/${choreId}/complete`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ memberId }),
  });
  const res = await completePost(req, { params: Promise.resolve({ id: choreId }) });
  return { status: res.status, json: await res.json() };
}

async function callUndo(choreId: string, completionId: string, token: string) {
  const req = new NextRequest(`http://localhost/api/chores/${choreId}/completions/${completionId}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${token}` },
  });
  const res = await undoDelete(req, { params: Promise.resolve({ id: choreId, completionId }) });
  return { status: res.status, json: await res.json() };
}

describe("chore rotation API", () => {
  it("POST /api/chores/[id]/skip-turn requires auth and family_manager role", async () => {
    const member = await createLogin("household_member");
    const kidA = await createFamilyMember(`KidA ${suffix()}`, 1);
    const kidB = await createFamilyMember(`KidB ${suffix()}`, 1);
    const choreId = await createRotatingChore([kidA, kidB]);

    const unauth = await callSkipTurn(choreId);
    expect(unauth.status).toBe(401);

    const forbidden = await callSkipTurn(choreId, member.token);
    expect(forbidden.status).toBe(403);
    expect(forbidden.json.error.code).toBe("FORBIDDEN");
  });

  it("skip-turn advances rotationIndex without creating a completion or awarding points", async () => {
    const manager = await createLogin("family_manager");
    const kidA = await createFamilyMember(`KidA ${suffix()}`, 1);
    const kidB = await createFamilyMember(`KidB ${suffix()}`, 1);
    const choreId = await createRotatingChore([kidA, kidB], "per_completion");

    const { status, json } = await callSkipTurn(choreId, manager.token);
    expect(status).toBe(200);
    expect(json.data).toEqual({
      choreId,
      rotationIndex: 1,
      currentTurnMemberId: kidB,
    });

    const completions = await db
      .select()
      .from(choreCompletions)
      .where(eq(choreCompletions.choreId, choreId));
    expect(completions).toHaveLength(0);
    expect((await getBalance(kidA)).points).toBe(0);
    expect((await getBalance(kidB)).points).toBe(0);
  });

  it("skip-turn returns 404 for unknown chore and 400 for archived chore", async () => {
    const manager = await createLogin("family_manager");
    expect((await callSkipTurn(randomUUID(), manager.token)).status).toBe(404);

    const kidA = await createFamilyMember(`KidA ${suffix()}`, 1);
    const kidB = await createFamilyMember(`KidB ${suffix()}`, 1);
    const archivedId = await createRotatingChore([kidA, kidB], "per_completion");
    await db.update(chores).set({ active: 0 }).where(eq(chores.id, archivedId));
    expect((await callSkipTurn(archivedId, manager.token)).status).toBe(400);
  });

  it("complete advances rotationIndex and undo reverts it on per_completion chores", async () => {
    const manager = await createLogin("family_manager");
    const kidA = await createFamilyMember(`KidA ${suffix()}`, 1);
    const kidB = await createFamilyMember(`KidB ${suffix()}`, 1);
    const choreId = await createRotatingChore([kidA, kidB], "per_completion");

    const boardStart = (await getChoreBoard()).filter((i) => i.chore.id === choreId);
    expect(boardStart).toHaveLength(1);
    expect(boardStart[0]?.currentTurnMemberId).toBe(kidA);
    expect(boardStart[0]?.memberId).toBe(kidA);
    expect(boardStart[0]?.rotationMembers).toEqual([kidA, kidB]);

    const completed = await callComplete(choreId, kidA, manager.token);
    expect(completed.status).toBe(201);

    const [afterComplete] = await db.select().from(chores).where(eq(chores.id, choreId));
    expect(afterComplete?.rotationIndex).toBe(1);

    const boardNext = (await getChoreBoard()).filter((i) => i.chore.id === choreId);
    expect(boardNext).toHaveLength(1);
    expect(boardNext[0]?.currentTurnMemberId).toBe(kidB);
    expect(boardNext[0]?.memberId).toBe(kidB);

    const undone = await callUndo(choreId, completed.json.data.id, manager.token);
    expect(undone.status).toBe(200);

    const [afterUndo] = await db.select().from(chores).where(eq(chores.id, choreId));
    expect(afterUndo?.rotationIndex).toBe(0);

    const boardReverted = (await getChoreBoard()).filter((i) => i.chore.id === choreId);
    expect(boardReverted).toHaveLength(1);
    expect(boardReverted[0]?.currentTurnMemberId).toBe(kidA);
  });
});
