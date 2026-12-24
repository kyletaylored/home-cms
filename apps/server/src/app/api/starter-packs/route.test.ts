import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { STARTER_PACKS } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { chores, familyMembers, listItems, lists, rewards, users } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { POST } from "./route";

async function login(role: "admin" | "family_manager" | "household_member") {
  const userId = randomUUID();
  const memberId = randomUUID();
  await db.insert(users).values({ id: userId, name: role, username: `u-${userId}`, passwordHash: "x", role });
  await db.insert(familyMembers).values({ id: memberId, name: role, isKid: 0, avatarColor: "#000000", userId });
  return { memberId, token: await signAccessToken(userId) };
}

function post(body: unknown, token?: string) {
  return POST(
    new NextRequest("http://localhost/api/starter-packs", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    }),
  );
}

const pack = (id: string) => STARTER_PACKS.find((p) => p.id === id)!;

beforeEach(async () => {
  await db.delete(chores);
  await db.delete(rewards);
  await db.delete(lists);
});

describe("POST /api/starter-packs", () => {
  it("adds whole packs of every kind, credited to the person who added them", async () => {
    const { token, memberId } = await login("family_manager");
    const res = await post({ packs: [{ id: "pet-care" }, { id: "small-treats" }, { id: "weekend-trip" }] }, token);
    expect(res.status).toBe(201);
    expect((await res.json()).data).toEqual({
      chores: pack("pet-care").items.length,
      rewards: pack("small-treats").items.length,
      lists: 1,
    });

    const saved = await db.select().from(chores);
    expect(saved.map((c) => c.name).sort()).toEqual(pack("pet-care").items.map((i) => i.name).sort());
    expect(saved.every((c) => c.createdByMemberId === memberId && c.active === 1)).toBe(true);
    expect((await db.select().from(rewards)).every((r) => r.costType === "points" && r.cost > 0)).toBe(true);
    const items = await db.select().from(listItems);
    expect(items.sort((a, b) => a.sortOrder - b.sortOrder).map((i) => i.label)).toEqual(
      pack("weekend-trip").items.map((i) => i.name),
    );
  });

  it("adds only the chosen items", async () => {
    const { token } = await login("admin");
    await post({ packs: [{ id: "pet-care", items: ["Walk the dog"] }] }, token);
    expect((await db.select().from(chores)).map((c) => c.name)).toEqual(["Walk the dog"]);
  });

  it("skips what the household already has, whatever the capitals", async () => {
    const { token } = await login("admin");
    await db.insert(chores).values({ id: randomUUID(), name: "feed the PET ", pointsValue: 1 });
    const body = { packs: [{ id: "pet-care" }, { id: "weekend-trip" }] };
    expect((await (await post(body, token)).json()).data).toMatchObject({ chores: 2, lists: 1 });
    expect((await (await post(body, token)).json()).data).toEqual({ chores: 0, rewards: 0, lists: 0 });
    expect(await db.select().from(chores)).toHaveLength(3);
  });

  it("lets a household member add lists but not chores or rewards", async () => {
    const { token } = await login("household_member");
    expect((await post({ packs: [{ id: "weekend-trip" }] }, token)).status).toBe(201);
    expect((await post({ packs: [{ id: "weekly-reset" }, { id: "pet-care" }] }, token)).status).toBe(403);
    expect((await post({ packs: [{ id: "big-goals" }] }, token)).status).toBe(403);
    expect(await db.select().from(lists)).toHaveLength(1);
  });

  it("rejects unknown packs, empty requests and signed-out requests", async () => {
    const { token } = await login("admin");
    expect((await post({ packs: [{ id: "nope" }] }, token)).status).toBe(400);
    expect((await post({ packs: [] }, token)).status).toBe(400);
    expect((await post(null, token)).status).toBe(400);
    expect((await post({ packs: [{ id: "pet-care" }] })).status).toBe(401);
  });
});

it("every pack and every item of a kind has its own name", () => {
  expect(new Set(STARTER_PACKS.map((p) => p.id)).size).toBe(STARTER_PACKS.length);
  for (const kind of ["chores", "rewards"] as const) {
    const names = STARTER_PACKS.filter((p) => p.kind === kind).flatMap((p) => p.items.map((i) => i.name.toLowerCase()));
    expect(new Set(names).size).toBe(names.length);
  }
});
