import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db/client";
import { choreAssignments, choreCompletions, chores, users, SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { signAccessToken } from "@/lib/auth/jwt";
import { createFamilyMember } from "@/test/fixtures";
import { getChoreBoard } from "./getChoreBoard";
import { POST as completeChore } from "@/app/api/chores/[id]/complete/route";
import { POST as createChore } from "@/app/api/chores/route";
import { PATCH as updateChore } from "@/app/api/chores/[id]/route";
import { POST as skipTurn } from "@/app/api/chores/[id]/skip-turn/route";

// Sunday January 18, 8 PM in New York. In UTC it is already Monday the 19th, and a new week.
const SUNDAY_EVENING = new Date("2026-01-19T01:00:00Z");
const MONDAY = 0;
const SUNDAY = 6;

let token: string;

const call = (body: unknown = {}, method = "POST") =>
  new NextRequest("http://localhost/api/chores", {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
const idParams = (id: string) => ({ params: Promise.resolve({ id }) });

async function addChore() {
  const id = randomUUID();
  await db.insert(chores).values({ id, name: `Chore ${id}`, pointsValue: 1 });
  return id;
}

async function assign(choreId: string, memberId: string, day: number, turnOrder = 0) {
  await db.insert(choreAssignments).values({
    id: randomUUID(),
    choreId,
    memberId,
    recurrence: "weekly",
    recurrenceDays: JSON.stringify([day]),
    turnOrder,
  });
}

const onBoard = async (choreId: string) => (await getChoreBoard()).find((item) => item.chore.id === choreId)!;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: SUNDAY_EVENING });
  await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "America/New_York");
  const id = randomUUID();
  await db.insert(users).values({ id, name: "Parent", username: `day-${id}`, passwordHash: "x", role: "admin" });
  token = await signAccessToken(id);
});

afterEach(async () => {
  vi.useRealTimers();
  await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
});

describe("chores in the evening, when UTC is already on the next day", () => {
  it("shows the chores of the household's weekday", async () => {
    const kid = await createFamilyMember(`Kid ${randomUUID()}`, 1);
    const sundayChore = await addChore();
    const mondayChore = await addChore();
    await assign(sundayChore, kid, SUNDAY);
    await assign(mondayChore, kid, MONDAY);

    expect((await onBoard(sundayChore)).due).toBe(true);
    expect((await onBoard(mondayChore)).due).toBe(false);
  });

  it("keeps a chore that was done this morning done", async () => {
    const kid = await createFamilyMember(`Kid ${randomUUID()}`, 1);
    const choreId = await addChore();
    await db.insert(choreCompletions).values({
      id: randomUUID(),
      choreId,
      completedByMemberId: kid,
      completedOn: "2026-01-18",
      rewardType: "points",
      rewardAmount: 1,
    });
    expect((await onBoard(choreId)).done).toBe(true);
  });

  it("records a completion on the household's date", async () => {
    const kid = await createFamilyMember(`Kid ${randomUUID()}`, 1);
    const choreId = await addChore();
    const res = await completeChore(call({ memberId: kid }), idParams(choreId));
    expect(res.status).toBe(201);
    expect((await res.json()).data.completedOn).toBe("2026-01-18");
    expect((await onBoard(choreId)).done).toBe(true);
  });

  it("starts a weekly rotation in the household's week, and doesn't pass the turn on early", async () => {
    const created = await createChore(call({ name: "Trash", pointsValue: 1, rotationMode: "weekly" }));
    expect((await created.json()).data.rotationAnchorDate).toBe("2026-01-18");

    const switched = await addChore();
    await updateChore(call({ rotationMode: "weekly" }, "PATCH"), idParams(switched));
    const anne = await createFamilyMember(`Anne ${randomUUID()}`, 1);
    const ben = await createFamilyMember(`Ben ${randomUUID()}`, 1);
    await assign(switched, anne, SUNDAY, 0);
    await assign(switched, ben, SUNDAY, 1);
    const item = await onBoard(switched);
    expect(item.chore.rotationAnchorDate).toBe("2026-01-18");
    expect(item.currentTurnMemberId).toBe(anne);

    const skipped = await skipTurn(call(), idParams(switched));
    expect((await skipped.json()).data.currentTurnMemberId).toBe(ben);
  });
});
