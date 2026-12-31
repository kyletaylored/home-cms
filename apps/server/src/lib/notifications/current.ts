import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { currentWeekStart, todayInZone, type NotificationType } from "@home-cms/shared";
import { householdTimeZone } from "@/lib/date-household";
import { toWallTime } from "@/lib/calendar/wallTime";
import { db } from "@/lib/db/client";
import { mealPlanEntries, mealPlans, notifications, recipes, tasks } from "@/lib/db/schema";
import { wantsNotification } from "./preferences";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Tonight's dinner is announced from noon. */
const DINNER_FROM = "12:00";
/** The kinds that say how things are now. Only `updateCurrentNotifications` adds and removes them. */
export const CURRENT_TYPES = ["task_due", "dinner_tonight"] as const satisfies readonly NotificationType[];

interface CurrentNotification {
  type: (typeof CURRENT_TYPES)[number];
  title: string;
  body: string | null;
  linkHref: string;
  sourceType: string;
  sourceId: string;
}

async function dueTasks(memberId: string, now: Date, timeZone: string): Promise<CurrentNotification[]> {
  const soon = toWallTime(new Date(now.getTime() + DAY_MS).toISOString(), timeZone);
  const open = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.assignedMemberId, memberId), isNull(tasks.completedAt), isNotNull(tasks.dueAt)));
  return open
    .filter((task) => (task.dueAt!.length === 10 ? task.dueAt! : toWallTime(task.dueAt!, timeZone)) <= soon)
    .map((task) => ({
      type: "task_due",
      title: `"${task.title}" is due`,
      body: null,
      linkHref: "/calendar",
      sourceType: "task",
      sourceId: task.id,
    }));
}

async function dinnerTonight(now: Date, timeZone: string): Promise<CurrentNotification[]> {
  if (toWallTime(now.toISOString(), timeZone).slice(11, 16) < DINNER_FROM) return [];
  const today = todayInZone(now, timeZone);
  const dayOfWeek = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const dinner = await db
    .select({ entry: mealPlanEntries, recipeName: recipes.name })
    .from(mealPlanEntries)
    .innerJoin(mealPlans, eq(mealPlans.id, mealPlanEntries.planId))
    .leftJoin(recipes, eq(recipes.id, mealPlanEntries.recipeId))
    .where(
      and(
        eq(mealPlans.weekStart, currentWeekStart(now, timeZone)),
        eq(mealPlanEntries.dayOfWeek, dayOfWeek),
        eq(mealPlanEntries.mealSlot, "dinner"),
      ),
    )
    .orderBy(asc(mealPlanEntries.id));
  const names = dinner.flatMap(({ entry, recipeName }) => {
    const name = entry.entryKind === "leftovers" ? "Leftovers" : entry.entryKind === "freeform" ? entry.freeformLabel : recipeName;
    return name ? [name] : [];
  });
  if (names.length === 0) return [];
  return [
    {
      type: "dinner_tonight",
      title: `Tonight: ${names.join(", ")}`,
      body: null,
      linkHref: "/planner",
      sourceType: "meal_day",
      sourceId: today,
    },
  ];
}

/**
 * Brings a member's notifications about how things are now in line with the tasks and the meal plan: adds the new ones,
 * renames changed ones, and removes those that no longer apply, such as a task that is done. Runs when the member's
 * notifications are read, so they are never behind. One that was read stays read.
 */
export async function updateCurrentNotifications(memberId: string, now: Date = new Date()): Promise<void> {
  const timeZone = await householdTimeZone();
  const wanted = [
    ...((await wantsNotification(memberId, "task_due")) ? await dueTasks(memberId, now, timeZone) : []),
    ...((await wantsNotification(memberId, "dinner_tonight")) ? await dinnerTonight(now, timeZone) : []),
  ];
  const keyOf = (item: { type: string; sourceId: string | null }) => `${item.type}:${item.sourceId}`;

  // Not awaited inside, so two reads at once can't both add the same one.
  db.transaction((tx) => {
    const stored = tx
      .select()
      .from(notifications)
      .where(and(eq(notifications.memberId, memberId), inArray(notifications.type, [...CURRENT_TYPES])))
      .all();
    const storedByKey = new Map(stored.map((row) => [keyOf(row), row]));
    for (const item of wanted) {
      const row = storedByKey.get(keyOf(item));
      storedByKey.delete(keyOf(item));
      if (!row) {
        tx.insert(notifications).values({ id: randomUUID(), memberId, createdAt: now.toISOString(), ...item }).run();
      } else if (row.title !== item.title) {
        tx.update(notifications).set({ title: item.title }).where(eq(notifications.id, row.id)).run();
      }
    }
    for (const row of storedByKey.values()) tx.delete(notifications).where(eq(notifications.id, row.id)).run();
  });
}
