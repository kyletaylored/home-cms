import { randomUUID } from "node:crypto";
import { and, eq, gte, lte, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarEvents, mealPlans, mealPlanEntries, recipes, tasks, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { addDays, dateOnly } from "@/lib/calendar/dateRange";
import { computeEventTimes } from "@/lib/calendar/sync";
import { toWallTime } from "@/lib/calendar/wallTime";

// The other half of the calendar_events.sourceType/sourceId contract
// documented in DATA_MODEL.md: since that pointer has no DB-level FK, every
// source table's delete path must call this to soft-delete its materialized
// projection (mirrors the deletedAt convention already used everywhere else
// calendar_events rows are removed, so syncEngine's push step still
// propagates the deletion to Google for rows that were already synced).
export async function deleteMaterializedCalendarEvents(
  sourceType: "meal_plan_entry" | "task",
  sourceId: string,
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(calendarEvents)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(calendarEvents.sourceType, sourceType), eq(calendarEvents.sourceId, sourceId)));
}

type Projection = {
  sourceType: "meal_plan_entry" | "task";
  sourceId: string;
  title: string;
  startAt: string;
  endAt: string;
};

const DEFAULT_MEAL_TIMES: Record<string, string> = { breakfast: "08:00", lunch: "12:00", snack: "15:00", dinner: "18:30" };

/** Wall-clock arithmetic, so it never moves with the server's time zone. */
function plusMinutes(wallTime: string, minutes: number): string {
  return new Date(Date.parse(`${wallTime.slice(0, 19)}Z`) + minutes * 60_000).toISOString().slice(0, 19);
}

async function mealProjections(today: string, windowEnd: string): Promise<Projection[]> {
  const plans = await db
    .select()
    .from(mealPlans)
    .where(and(gte(mealPlans.weekStart, addDays(today, -6)), lte(mealPlans.weekStart, windowEnd)));
  if (!plans.length) return [];
  const weekStarts = new Map(plans.map((plan) => [plan.id, plan.weekStart]));
  const rows = await db
    .select({ entry: mealPlanEntries, recipeName: recipes.name, prepMinutes: recipes.prepMinutes, cookMinutes: recipes.cookMinutes })
    .from(mealPlanEntries)
    .leftJoin(recipes, eq(recipes.id, mealPlanEntries.recipeId))
    .where(inArray(mealPlanEntries.planId, [...weekStarts.keys()]));
  const dinnerTime = (await getSetting(SETTING_KEYS.GCAL_MEAL_TIME)) || DEFAULT_MEAL_TIMES.dinner;

  return rows.flatMap(({ entry, recipeName, prepMinutes, cookMinutes }) => {
    const weekStart = weekStarts.get(entry.planId)!;
    const date = addDays(weekStart, entry.dayOfWeek);
    if (date < today || date > windowEnd) return [];
    const title =
      entry.entryKind === "freeform"
        ? (entry.freeformLabel ?? "Meal")
        : entry.entryKind === "leftovers"
          ? "Leftovers"
          : (recipeName ?? "Meal");
    const time = entry.mealSlot === "dinner" ? dinnerTime : (DEFAULT_MEAL_TIMES[entry.mealSlot] ?? dinnerTime);
    // The same length as an event that the planner publishes.
    const minutes = entry.recipeId ? (prepMinutes ?? 0) + (cookMinutes ?? 0) : 60;
    const { start, end } = computeEventTimes(weekStart, entry.dayOfWeek, time, minutes);
    return [{ sourceType: "meal_plan_entry" as const, sourceId: entry.id, title, startAt: start, endAt: end }];
  });
}

async function taskProjections(today: string, windowEnd: string, timeZone: string): Promise<Projection[]> {
  const dueTasks = await db.select().from(tasks).where(isNotNull(tasks.dueAt));
  return dueTasks.flatMap((task) => {
    // A bare date has no time of its own.
    const startAt = task.dueAt!.length === 10 ? `${task.dueAt}T09:00:00` : toWallTime(task.dueAt!, timeZone);
    const date = dateOnly(startAt);
    if (date < today || date > windowEnd || Number.isNaN(Date.parse(startAt))) return [];
    return [{ sourceType: "task" as const, sourceId: task.id, title: task.title, startAt, endAt: plusMinutes(startAt, 30) }];
  });
}

/**
 * Brings the calendar_events rows for meals and tasks in line with the planner and the task list, from today to
 * `windowDays` ahead: adds what is missing, updates what changed, and removes what is gone. The sync then sends the
 * differences to Google. Chores are never materialized: they are left out of the sync.
 */
export async function materializeCalendarEvents(
  windowDays = 60,
  today = new Date().toISOString().slice(0, 10),
  timeZone = "UTC",
): Promise<{ created: number }> {
  const windowEnd = addDays(today, windowDays);
  const wanted = [...(await mealProjections(today, windowEnd)), ...(await taskProjections(today, windowEnd, timeZone))];
  const rows = await db.select().from(calendarEvents).where(isNotNull(calendarEvents.sourceType));
  const rowFor = new Map(rows.map((row) => [`${row.sourceType}:${row.sourceId}`, row]));
  const now = new Date().toISOString();
  let created = 0;

  for (const item of wanted) {
    const key = `${item.sourceType}:${item.sourceId}`;
    const row = rowFor.get(key);
    rowFor.delete(key);
    if (!row) {
      await db.insert(calendarEvents).values({ id: randomUUID(), ...item, allDay: 0, updatedAt: now });
      created++;
      continue;
    }
    // Someone deleted this event in Google (one we removed ourselves is still linked, or has no row). It stays away until
    // the meal or task moves to another time.
    if (row.deletedAt && !row.googleEventId && row.startAt === item.startAt) continue;
    if (!row.deletedAt && row.title === item.title && row.startAt === item.startAt && row.endAt === item.endAt) continue;
    await db
      .update(calendarEvents)
      .set({ title: item.title, startAt: item.startAt, endAt: item.endAt, deletedAt: null, updatedAt: now })
      .where(eq(calendarEvents.id, row.id));
  }

  // What is left has no meal or task in the window any more. Days that have passed are left as they were.
  for (const row of rowFor.values()) {
    if (row.deletedAt || dateOnly(row.startAt) < today) continue;
    if (row.googleEventId) {
      await db.update(calendarEvents).set({ deletedAt: now, updatedAt: now }).where(eq(calendarEvents.id, row.id));
    } else {
      await db.delete(calendarEvents).where(eq(calendarEvents.id, row.id));
    }
  }

  return { created };
}
