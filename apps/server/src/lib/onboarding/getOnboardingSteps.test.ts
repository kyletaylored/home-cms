import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db/client";
import {
  choreAssignments,
  chores,
  familyMembers,
  mealPlanEntries,
  mealPlans,
  memberAvoidances,
  SETTING_KEYS,
} from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { getOnboardingSteps } from "./getOnboardingSteps";

async function addMember() {
  const id = randomUUID();
  await db.insert(familyMembers).values({ id, name: `Member ${id.slice(0, 8)}`, isKid: 0 });
  return id;
}
const doneIds = async () => (await getOnboardingSteps())?.filter((step) => step.done).map((step) => step.id);

describe("getOnboardingSteps", () => {
  beforeEach(async () => {
    await db.delete(mealPlans);
    await db.delete(chores);
    await db.delete(familyMembers);
    await setSetting(SETTING_KEYS.ONBOARDING_HIDDEN, "");
  });

  it("ticks each step off from the household's own data, then goes away", async () => {
    const memberId = await addMember();
    expect(await doneIds()).toEqual([]); // one person is just the admin

    await addMember();
    expect(await doneIds()).toEqual(["family"]);

    await db.insert(memberAvoidances).values({ id: randomUUID(), memberId, avoidanceValue: "peanut" });
    const choreId = randomUUID();
    await db.insert(chores).values({ id: choreId, name: "Make bed", pointsValue: 5 });
    expect(await doneIds()).toEqual(["family", "avoidances"]); // a chore nobody has yet doesn't count

    await db.insert(choreAssignments).values({ id: randomUUID(), choreId, memberId });
    const planId = randomUUID();
    await db.insert(mealPlans).values({ id: planId, weekStart: "2026-12-21" });
    expect(await doneIds()).toEqual(["family", "avoidances", "chores"]);

    await db.insert(mealPlanEntries).values({ id: randomUUID(), planId, dayOfWeek: 0, mealSlot: "dinner" });
    expect(await getOnboardingSteps()).toBeNull();

    await db.delete(chores);
    expect(await getOnboardingSteps()).toBeNull(); // finished once is finished
  });

  it("stays away once hidden", async () => {
    await addMember();
    await setSetting(SETTING_KEYS.ONBOARDING_HIDDEN, "1");
    expect(await getOnboardingSteps()).toBeNull();
  });
});
