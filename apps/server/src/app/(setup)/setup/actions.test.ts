import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { MEMBER_COLORS } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { chores, dashboardLayouts, familyMembers, ingredientGroups, memberAvoidances, SETTING_KEYS, users } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";

const jar = new Map<string, string>();
const setCookie = vi.fn((name: string, value: string) => void jar.set(name, value));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: setCookie }),
  headers: async () => new Headers({ host: "localhost:3000" }),
}));

const { completeSetup } = await import("./actions");

function form(fields: Record<string, string> = {}) {
  const data = new FormData();
  const all = {
    householdName: "The Murphys",
    name: "Sam",
    username: "sam",
    email: "",
    password: "setup-password-123",
    timeZone: "America/Chicago",
    family: JSON.stringify([
      { name: "Robin", isKid: false },
      { name: "Alex", isKid: true },
    ]),
    starterPacks: JSON.stringify({ packs: [{ id: "outdoor" }] }),
    ...fields,
  };
  for (const [key, value] of Object.entries(all)) data.set(key, value);
  return data;
}

beforeEach(async () => {
  jar.clear();
  setCookie.mockReset().mockImplementation((name, value) => void jar.set(name, value));
  await db.delete(chores);
  await db.delete(familyMembers);
  await db.delete(users);
  await setSetting(SETTING_KEYS.SETUP_COMPLETE, "");
  await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
});

describe("completeSetup", () => {
  it("creates the household and signs the admin in", async () => {
    expect(await completeSetup(form())).toEqual({ success: true });

    const members = await db.select().from(familyMembers);
    expect(members.map((m) => [m.name, m.isKid, m.avatarColor]).sort()).toEqual([
      ["Alex", 1, MEMBER_COLORS[2]],
      ["Robin", 0, MEMBER_COLORS[1]],
      ["Sam", 0, MEMBER_COLORS[0]],
    ]);
    expect(await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE)).toBe("America/Chicago");
    expect(await db.select().from(chores)).toHaveLength(4);
    expect(await db.select().from(dashboardLayouts)).toHaveLength(1);
    expect([...jar.keys()].sort()).toEqual(["accessToken", "refreshToken"]);
  });

  it("links allergen groups selected during setup to member_avoidances", async () => {
    const res = await completeSetup(
      form({
        family: JSON.stringify([
          { name: "Robin", isKid: false, avoidGroupSlugs: [] },
          { name: "Alex", isKid: true, avoidGroupSlugs: ["dairy", "tree-nuts"] },
        ]),
      }),
    );
    expect(res).toEqual({ success: true });

    const alex = (await db.select().from(familyMembers)).find((m) => m.name === "Alex");
    expect(alex).toBeDefined();
    const alexAvoidances = await db.select().from(memberAvoidances).where(eq(memberAvoidances.memberId, alex!.id));
    expect(alexAvoidances).toHaveLength(2);
    const groups = await db.select().from(ingredientGroups);
    const groupSlugById = new Map(groups.map((g) => [g.id, g.slug]));
    expect(alexAvoidances.map((a) => groupSlugById.get(a.groupId!)).sort()).toEqual(["dairy", "tree-nuts"]);
    expect(alexAvoidances.every((a) => a.severity === "avoid")).toBe(true);
  });

  it("fails setup and rolls back if seeding allergen groups fails", async () => {
    const seedGroups = await import("@/lib/db/seed-groups");
    const spy = vi.spyOn(seedGroups, "seedIngredientGroups").mockRejectedValueOnce(new Error("seed boom"));
    try {
      const res = await completeSetup(
        form({
          family: JSON.stringify([{ name: "Alex", isKid: true, avoidGroupSlugs: ["dairy"] }]),
        }),
      );
      expect(res).toHaveProperty("error");
      expect(await db.select().from(users)).toHaveLength(0);
      expect(await db.select().from(familyMembers)).toHaveLength(0);
      expect(await getSetting(SETTING_KEYS.SETUP_COMPLETE)).not.toBe("1");
    } finally {
      spy.mockRestore();
    }
  });

  it("fails setup and rolls back if a requested allergen group is missing after seeding", async () => {
    await db.delete(ingredientGroups);
    const seedGroups = await import("@/lib/db/seed-groups");
    const spy = vi.spyOn(seedGroups, "seedIngredientGroups").mockResolvedValueOnce(undefined);
    try {
      const res = await completeSetup(
        form({
          family: JSON.stringify([{ name: "Alex", isKid: true, avoidGroupSlugs: ["dairy"] }]),
        }),
      );
      expect(res).toHaveProperty("error");
      expect(await db.select().from(users)).toHaveLength(0);
      expect(await db.select().from(familyMembers)).toHaveLength(0);
      expect(await getSetting(SETTING_KEYS.SETUP_COMPLETE)).not.toBe("1");
    } finally {
      spy.mockRestore();
    }
  });

  it("refuses a second run, without a session", async () => {
    await completeSetup(form());
    jar.clear();
    expect(await completeSetup(form({ username: "intruder" }))).toHaveProperty("error");
    expect(await db.select().from(users)).toHaveLength(1);
    expect(jar.size).toBe(0);
  });

  it("lets only one of two simultaneous runs through", async () => {
    const results = await Promise.all([completeSetup(form()), completeSetup(form({ username: "other" }))]);
    expect(results.filter((result) => "success" in result)).toHaveLength(1);
    expect(await db.select().from(users)).toHaveLength(1);
    expect(await db.select().from(familyMembers)).toHaveLength(3);
  });

  it("leaves nothing behind when saving fails, so it can be run again", async () => {
    // A leftover login with the same name makes the insert fail.
    await db.insert(users).values({ id: "leftover", name: "Old", username: "sam", passwordHash: "x" });
    expect(await completeSetup(form())).toHaveProperty("error");
    expect(await db.select().from(familyMembers)).toHaveLength(0);
    expect(await getSetting(SETTING_KEYS.SETUP_COMPLETE)).not.toBe("1");
    expect(jar.size).toBe(0);
  });

  it("ignores a time zone, family or packs it can't read", async () => {
    const result = await completeSetup(form({ timeZone: "Mars/Base", family: "{nope", starterPacks: "[" }));
    expect(result).toEqual({ success: true });
    expect(await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE)).toBe("UTC");
    expect(await db.select().from(familyMembers)).toHaveLength(1);
  });

  it("rejects a bad email and a short password", async () => {
    expect(await completeSetup(form({ email: "foo" }))).toHaveProperty("error");
    expect(await completeSetup(form({ password: "short" }))).toHaveProperty("error");
    expect(await db.select().from(users)).toHaveLength(0);
  });

  it("still finishes when signing in fails", async () => {
    setCookie.mockImplementation(() => {
      throw new Error("no cookies here");
    });
    expect(await completeSetup(form())).toEqual({ success: true });
    expect(await getSetting(SETTING_KEYS.SETUP_COMPLETE)).toBe("1");
  });
});
