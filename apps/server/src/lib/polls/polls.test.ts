import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Poll } from "@home-cms/shared";

const { db } = await import("@/lib/db/client");
const { devices, familyMembers, ingredientCatalog, ingredients, memberAvoidances, pollOptions, polls, pollVoters, recipes, users } = await import("@/lib/db/schema");
const { factoryResetFull } = await import("@/lib/db/factory-reset");
const { signAccessToken } = await import("@/lib/auth/jwt");
const { createPendingDevice, pairDevice } = await import("@/lib/auth/devices");
const { getPolls } = await import("./service");
const { GET, POST } = await import("@/app/api/polls/route");
const { DELETE } = await import("@/app/api/polls/[id]/route");
const { POST: CLOSE } = await import("@/app/api/polls/[id]/close/route");
const { PUT: VOTE } = await import("@/app/api/polls/[id]/vote/route");

type Who = "manager" | "adult" | "child";
const ROLES = { manager: "family_manager", adult: "household_member", child: "child" } as const;
const members: Record<Who | "toddler", string> = { manager: "", adult: "", child: "", toddler: "" };
const tokens: Record<Who, string> = { manager: "", adult: "", child: "" };

const request = (method: string, headers: Record<string, string>, body?: unknown, path = "") =>
  new NextRequest(`http://localhost/api/polls${path}`, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const as = (who: Who) => ({ authorization: `Bearer ${tokens[who]}` });
const props = (id: string) => ({ params: Promise.resolve({ id }) });
const answer = async (res: Response) => ({ status: res.status, ...((await res.json()) as { data: Poll; error: { message: string } | null }) });

const question = () => ({ question: "Dinner?", options: ["Pizza", "Pasta", "Soup"], memberIds: Object.values(members) });
const start = async (body: object = {}, who: Who = "manager") => answer(await POST(request("POST", as(who), { ...question(), ...body })));
const vote = async (poll: Poll, memberId: string, choice: number, headers: Record<string, string> = as("manager")) =>
  answer(await VOTE(request("PUT", headers, { memberId, optionId: poll.options[choice]!.id }, `/${poll.id}/vote`), props(poll.id)));
const close = async (poll: Poll, who: Who = "manager") => answer(await CLOSE(request("POST", as(who)), props(poll.id)));

beforeEach(async () => {
  await factoryResetFull();
  for (const who of ["manager", "adult", "child"] as const) {
    const id = randomUUID();
    await db.insert(users).values({ id, name: who, username: who, passwordHash: "x", role: ROLES[who], createdAt: "2026-01-01" } as typeof users.$inferInsert);
    members[who] = randomUUID();
    await db.insert(familyMembers).values({ id: members[who], name: who, isKid: who === "child" ? 1 : 0, userId: id });
    tokens[who] = await signAccessToken(id);
  }
  members.toddler = randomUUID();
  await db.insert(familyMembers).values({ id: members.toddler, name: "toddler", isKid: 1 });
});

describe("starting a poll", () => {
  it("is for managers, and keeps the choices in order", async () => {
    const { status, data } = await start();
    expect(status).toBe(201);
    expect(data).toMatchObject({ question: "Dinner?", open: true, closesAt: null, createdByMemberId: members.manager, myOptionId: null });
    expect(data.options.map((option) => option.label)).toEqual(["Pizza", "Pasta", "Soup"]);
    expect(data.voters.map((voter) => voter.memberId)).toEqual(Object.values(members));
    expect((await start({}, "adult")).status).toBe(403);
    expect((await start({}, "child")).status).toBe(403);
  });

  it.each([
    [{ question: "  " }, "Write a question"],
    [{ options: ["Pizza"] }, "Add at least two choices"],
    [{ options: ["Pizza", " pizza "] }, "Two choices are the same"],
    [{ memberIds: [] }, "Choose who can vote"],
    [{ closesAt: "2020-01-01T00:00:00Z" }, "Choose an end time that is still to come"],
  ])("refuses %j", async (body, message) => {
    expect(await start(body)).toMatchObject({ status: 400, error: { message } });
  });

  it("refuses someone who isn't in the family", async () => {
    expect((await start({ memberIds: ["nobody"] })).status).toBe(404);
    expect(await db.select().from(polls)).toEqual([]);
  });
});

describe("voting", () => {
  it("counts one vote per person, which can change", async () => {
    const { data: poll } = await start();
    await vote(poll, members.adult, 0);
    await vote(poll, members.adult, 1);
    await vote(poll, members.toddler, 1);
    const { data } = await close(poll);
    expect(data.options.map(({ votes, won }) => [votes, won])).toEqual([[0, false], [2, true], [0, false]]);
  });

  it("shows who has voted but not what, until the poll ends", async () => {
    const { data: poll } = await start();
    const { data } = await vote(poll, members.adult, 0);
    expect(data.voters.find((voter) => voter.memberId === members.adult)).toEqual({ memberId: members.adult, voted: true });
    expect(data.options.every((option) => option.votes === null && !option.won)).toBe(true);
    expect(data.myOptionId).toBeNull(); // the manager's own vote, not the one just cast
    expect(JSON.stringify(await getPolls(null))).not.toContain(`"myOptionId":"`);
    const [own] = await getPolls(members.adult);
    expect(own!.myOptionId).toBe(poll.options[0]!.id);
  });

  it("shows a tie as a tie, and no winner without votes", async () => {
    const { data: tied } = await start();
    await vote(tied, members.adult, 0);
    await vote(tied, members.child, 2);
    expect((await close(tied)).data.options.map((option) => option.won)).toEqual([true, false, true]);
    const { data: empty } = await start();
    expect((await close(empty)).data.options.some((option) => option.won)).toBe(false);
  });

  it("lets a child vote only for themselves", async () => {
    const { data: poll } = await start();
    expect((await vote(poll, members.child, 0, as("child"))).status).toBe(200);
    expect((await vote(poll, members.toddler, 0, as("child"))).status).toBe(403);
    expect((await vote(poll, members.toddler, 0, as("adult"))).status).toBe(200);
  });

  it("works on a kitchen screen for whoever taps their name", async () => {
    const created = createPendingDevice({ name: "Kitchen", addedByMemberId: members.manager });
    const cookie = `deviceToken=${pairDevice({ code: created.code })!.deviceToken}`;
    const { data: poll } = await start();
    expect(await vote(poll, members.toddler, 1, { cookie })).toMatchObject({ status: 200, data: { myOptionId: null } });
    expect((await POST(request("POST", { cookie }, question()))).status).toBe(401);
    expect((await CLOSE(request("POST", { cookie }), props(poll.id))).status).toBe(401);
    expect(await db.select().from(devices)).toHaveLength(1);
  });

  it("keeps the login's vote to itself on a tablet in kiosk mode, but not on a child's own device", async () => {
    const { data: poll } = await start();
    const kiosk = (who: Who) => ({ ...as(who), cookie: "kiosk_mode=1" });
    expect((await vote(poll, members.adult, 0, as("adult"))).data.myOptionId).toBe(poll.options[0]!.id);
    expect((await vote(poll, members.adult, 0, kiosk("adult"))).data.myOptionId).toBeNull();
    expect((await (await GET(request("GET", kiosk("adult")))).json()).data[0].myOptionId).toBeNull();
    expect((await vote(poll, members.child, 1, kiosk("child"))).data.myOptionId).toBe(poll.options[1]!.id);
  });

  it("refuses people who aren't asked, choices of another poll, and polls that ended", async () => {
    const { data: poll } = await start({ memberIds: [members.adult] });
    const { data: other } = await start();
    expect((await vote(poll, members.toddler, 0)).status).toBe(403);
    expect((await vote({ ...poll, options: other.options }, members.adult, 0)).status).toBe(404);
    expect((await vote({ ...poll, id: "gone" }, members.adult, 0)).status).toBe(404);
    await close(poll);
    expect((await vote(poll, members.adult, 0)).status).toBe(409);
  });
});

describe("ending and deleting", () => {
  it("ends by itself at its end time", async () => {
    const { data: poll } = await start({ closesAt: new Date(Date.now() + 60_000).toISOString() });
    await vote(poll, members.adult, 0);
    await db.update(polls).set({ closesAt: "2026-01-01T00:00:00.000Z" }).where(eq(polls.id, poll.id));
    expect((await vote(poll, members.adult, 1)).status).toBe(409);
    expect((await getPolls(null))[0]).toMatchObject({ open: false, options: [{ votes: 1, won: true }, { votes: 0 }, { votes: 0 }] });
  });

  it("is for managers", async () => {
    const { data: poll } = await start();
    expect((await close(poll, "adult")).status).toBe(403);
    expect((await DELETE(request("DELETE", as("adult")), props(poll.id))).status).toBe(403);
  });

  it("deletes the choices and votes too", async () => {
    const { data: poll } = await start();
    await vote(poll, members.adult, 0);
    expect((await DELETE(request("DELETE", as("manager")), props(poll.id))).status).toBe(200);
    expect((await DELETE(request("DELETE", as("manager")), props(poll.id))).status).toBe(404);
    expect(await db.select().from(pollOptions)).toEqual([]);
    expect(await db.select().from(pollVoters)).toEqual([]);
  });

  it("keeps the poll when a family member is removed, without their vote", async () => {
    const { data: poll } = await start();
    await vote(poll, members.toddler, 0);
    await db.delete(familyMembers).where(eq(familyMembers.id, members.toddler));
    await db.delete(familyMembers).where(eq(familyMembers.id, members.manager));
    const [left] = await getPolls(null);
    expect(left).toMatchObject({ id: poll.id, createdByMemberId: null });
    expect(left!.voters).toHaveLength(2);
  });

  it("lists the poll that ended last first among the results", async () => {
    const { data: first } = await start({ question: "First" });
    const { data: second } = await start({ question: "Second" });
    await db.update(polls).set({ closedAt: "2026-02-02T00:00:00.000Z" }).where(eq(polls.id, first.id));
    await db.update(polls).set({ closesAt: "2026-02-01T00:00:00.000Z" }).where(eq(polls.id, second.id));
    expect((await getPolls(null)).map((poll) => poll.id)).toEqual([first.id, second.id]);
    const { data: open } = await start({ question: "Open" });
    await db.update(polls).set({ createdAt: "2020-01-01T00:00:00.000Z" }).where(eq(polls.id, open.id));
    expect((await getPolls(null, { limit: 1 }))[0]!.id).toBe(open.id);
  });

  it("lists open polls before ended ones", async () => {
    const { data: older } = await start({ question: "Older" });
    const { data: newer } = await start({ question: "Newer" });
    await close(newer);
    const { data } = await (await GET(request("GET", as("child")))).json();
    expect(data.map((poll: Poll) => poll.id)).toEqual([older.id, newer.id]);
  });
});

describe("recipes as choices", () => {
  const recipe = async (name: string, ingredient?: string) => {
    const id = randomUUID();
    await db.insert(recipes).values({ id, name } as typeof recipes.$inferInsert);
    if (ingredient) {
      const catalogId = randomUUID();
      await db.insert(ingredientCatalog).values({ id: catalogId, name: ingredient, nameNormalized: ingredient, category: "protein" } as typeof ingredientCatalog.$inferInsert);
      await db.insert(ingredients).values({ id: randomUUID(), recipeId: id, catalogId } as typeof ingredients.$inferInsert);
      for (const memberId of [members.toddler, members.adult]) {
        await db
          .insert(memberAvoidances)
          .values({ id: randomUUID(), memberId, catalogId, avoidanceValue: ingredient, severity: "avoid" } as typeof memberAvoidances.$inferInsert);
      }
    }
    return id;
  };

  it("takes the recipe's name and flags what the voters avoid", async () => {
    const recipeId = await recipe("Shrimp tacos", "poll-test shrimp");
    const { status, data } = await start({ options: [{ recipeId }, "Soup"], memberIds: [members.toddler, members.manager] });
    expect(status).toBe(201);
    expect(data.options[0]).toMatchObject({ label: "Shrimp tacos", recipeId });
    expect(data.options[0]!.avoidanceFlags.map((flag) => flag.memberName)).toEqual(["toddler"]); // the other one can't vote
    expect(data.options[1]).toMatchObject({ label: "Soup", recipeId: null, avoidanceFlags: [] });
  });

  it("refuses an unknown recipe, or two choices that read the same", async () => {
    expect((await start({ options: [{ recipeId: "nope" }, "Soup"] })).status).toBe(404);
    const recipeId = await recipe("Soup");
    expect((await start({ options: [{ recipeId }, "soup"] })).status).toBe(400);
    expect((await start({ options: [{ recipeId }, { recipeId }] })).status).toBe(400);
    expect((await start({ options: [{ recipeId }, { recipeId: await recipe("soup") }] })).status).toBe(400);
  });

  it("keeps the choice and its votes when the recipe is deleted", async () => {
    const recipeId = await recipe("Curry");
    const { data: poll } = await start({ options: [{ recipeId }, "Soup"] });
    await vote(poll, members.child, 0);
    await db.delete(recipes).where(eq(recipes.id, recipeId));
    const { data } = await close(poll);
    expect(data.options[0]).toMatchObject({ label: "Curry", recipeId: null, votes: 1, won: true });
  });
});
