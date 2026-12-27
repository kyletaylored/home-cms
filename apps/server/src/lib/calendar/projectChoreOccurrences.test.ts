import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions } from "@/lib/db/schema";
import { createFamilyMember } from "@/test/fixtures";
import { SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { projectChoreOccurrences } from "./projectChoreOccurrences";
import { addDays } from "./dateRange";

// Mon=0..Sun=6, matching the recurrenceDays convention used everywhere else.
async function createWeeklyChore(memberId: string, recurrenceDays: number[]) {
  const choreId = randomUUID();
  await db.insert(chores).values({ id: choreId, name: "Take out trash", pointsValue: 5 });
  await db.insert(choreAssignments).values({
    id: randomUUID(),
    choreId,
    memberId,
    recurrence: "weekly",
    recurrenceDays: JSON.stringify(recurrenceDays),
  });
  return choreId;
}

// Finds the Monday on/before `date`, matching mealPlanEntries.dayOfWeek's
// 0=Mon..6=Sun convention.
function mondayOnOrBefore(date: string): string {
  const isoWeekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // 0=Mon..6=Sun
  return addDays(date, -isoWeekday);
}

describe("projectChoreOccurrences", () => {
  it("only occurs on the assignment's configured weekdays across a 2-week range", async () => {
    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    const choreId = await createWeeklyChore(memberId, [0, 2, 4]); // Mon/Wed/Fri

    const monday = mondayOnOrBefore(new Date().toISOString().slice(0, 10));
    const start = monday;
    const end = addDays(monday, 13); // covers 2 full weeks

    const occurrences = await projectChoreOccurrences(start, end);
    const mine = occurrences.filter((o) => o.chore.id === choreId);

    // 3 due days * 2 weeks = 6 occurrences.
    expect(mine).toHaveLength(6);
    for (const occurrence of mine) {
      const isoWeekday = (new Date(`${occurrence.date}T00:00:00Z`).getUTCDay() + 6) % 7;
      expect([0, 2, 4]).toContain(isoWeekday);
    }
  });

  it("puts a one-time chore on the household's date, not the UTC date", async () => {
    await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "America/New_York");
    try {
      const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
      const choreId = randomUUID();
      await db.insert(chores).values({ id: choreId, name: "Clean the car", pointsValue: 5 });
      // 8 PM on January 14 in New York.
      await db
        .insert(choreAssignments)
        .values({ id: randomUUID(), choreId, memberId, recurrence: "once", createdAt: "2026-01-15 01:00:00" });

      const mine = (await projectChoreOccurrences("2026-01-12", "2026-01-18")).filter((o) => o.chore.id === choreId);
      expect(mine.map((o) => o.date)).toEqual(["2026-01-14"]);
    } finally {
      await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
    }
  });

  it("marks only the specific date's completion as done", async () => {
    const memberId = await createFamilyMember(`Member ${randomUUID().slice(0, 8)}`);
    const choreId = await createWeeklyChore(memberId, [0, 2, 4]); // Mon/Wed/Fri

    const monday = mondayOnOrBefore(new Date().toISOString().slice(0, 10));
    const wednesday = addDays(monday, 2);
    await db.insert(choreCompletions).values({
      id: randomUUID(),
      choreId,
      completedByMemberId: memberId,
      completedOn: wednesday,
      rewardType: "points",
      rewardAmount: 5,
    });

    const occurrences = await projectChoreOccurrences(monday, addDays(monday, 6));
    const mine = occurrences.filter((o) => o.chore.id === choreId);

    const wedOccurrence = mine.find((o) => o.date === wednesday);
    const mondayOccurrence = mine.find((o) => o.date === monday);
    expect(wedOccurrence?.done).toBe(true);
    expect(mondayOccurrence?.done).toBe(false);
  });
});
