// Must stay the first import: refuses any database but demo.db/e2e.db before ./client opens it.
import "./demo-guard-env";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "./client";
import {
  users,
  familyMembers,
  recipes,
  mealPlans,
  mealPlanEntries,
  chores,
  choreAssignments,
  choreCompletions,
  rewards,
  bankTransactions,
  calendarEvents,
  tasks,
  SETTING_KEYS,
} from "./schema";
import { hashPassword } from "@/lib/auth/password";
import { setSetting } from "@/lib/db/settings";
import { emitNotification } from "@/lib/notifications/emit";
import { seedCatalog, seedDashboardWidgetDefinitions } from "./seed-catalog";
import { seedRecipes } from "./seed-recipes";
import { seedDemoMembers } from "./seed-demo-members";
import { provisionDefaultLayouts } from "@/lib/dashboard/provisionDefaultLayout";
import { currentWeekStart } from "@/lib/date";
import { DEMO_USERNAME, DEMO_PASSWORD } from "./demo-credentials";


function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const DEMO_RECIPE_IMAGES: Record<string, string> = {
  "Cheese Quesadillas": "/demo-recipes/cheese-quesadillas.jpg",
  "Tuna Mac and Cheese": "/demo-recipes/tuna-mac-and-cheese.jpg",
  "Honey Garlic Chicken Bowls": "/demo-recipes/honey-garlic-chicken-bowls.jpg",
};

// Builds a realistic, click-around-able household on top of the existing
// seedCatalog()/seedRecipes() baseline (ingredient catalog, 15 recipes)
// plus seedDemoMembers() (the generic Parent/Kid 1/Kid 2 members + avoidances) rather than
// duplicating that data — this only adds the pieces that baseline doesn't
// cover: a login, chores/completions, rewards/a payout, a meal plan,
// calendar events, tasks, and a couple of notifications. Meant to run
// against its own DATABASE_PATH (see package.json's demo:* scripts /
// root Makefile's `make demo`), never the real household's database.
export async function seedDemo() {
  await seedCatalog();
  await seedRecipes();
  await seedDemoMembers();
  await seedDashboardWidgetDefinitions();

  // Attach local demo cover photos only in demo/e2e seeding (leaving real installs untouched).
  for (const [name, imageUrl] of Object.entries(DEMO_RECIPE_IMAGES)) {
    await db
      .update(recipes)
      .set({ imageUrl })
      .where(and(eq(recipes.name, name), isNull(recipes.imageUrl)));
  }

  await setSetting(SETTING_KEYS.HOUSEHOLD_NAME, "The Demo Family");
  await setSetting(SETTING_KEYS.SETUP_COMPLETE, "1");

  const existingDemoUser = await db.query.users.findFirst({ where: eq(users.username, DEMO_USERNAME) });
  if (existingDemoUser) {
    console.log(`Demo login already seeded (username: ${DEMO_USERNAME}), skipping the rest of demo seeding.`);
    return;
  }

  const members = await db.select().from(familyMembers);
  const parent = members.find((m) => !m.isKid) ?? members[0];
  const kids = members.filter((m) => m.isKid);
  const [kid1, kid2] = kids;
  if (!parent || !kid1 || !kid2) {
    console.log("Expected seedDemoMembers() to have created Parent/Kid 1/Kid 2 — skipping demo seed.");
    return;
  }

  // Login — links the existing "Parent" member to a real account so the
  // demo can actually be signed into.
  const demoUserId = randomUUID();
  await db.insert(users).values({
    id: demoUserId,
    name: parent.name,
    username: DEMO_USERNAME,
    passwordHash: await hashPassword(DEMO_PASSWORD),
    role: "admin",
  });
  await db.update(familyMembers).set({ userId: demoUserId }).where(eq(familyMembers.id, parent.id));

  const today = new Date().toISOString().slice(0, 10);

  // Chores — a spread of recurrences across both kids, with some
  // completion history so balances/streaks look real.
  const choreDefs = [
    { name: "Make bed", icon: "🛏️", pointsValue: 5, recurrence: "daily" as const, members: [kid1.id, kid2.id] },
    {
      name: "Take out trash",
      icon: "🗑️",
      currencyValueCents: 100,
      recurrence: "weekly" as const,
      recurrenceDays: [0, 3], // Mon, Thu
      members: [kid1.id],
    },
    { name: "Feed the dog", icon: "🐶", pointsValue: 10, recurrence: "daily" as const, members: [kid2.id] },
    {
      name: "Clean room",
      icon: "🧹",
      pointsValue: 15,
      currencyValueCents: 200,
      recurrence: "weekly" as const,
      recurrenceDays: [5], // Sat
      members: [kid1.id, kid2.id],
    },
  ];

  for (const def of choreDefs) {
    const choreId = randomUUID();
    await db.insert(chores).values({
      id: choreId,
      name: def.name,
      icon: def.icon,
      pointsValue: def.pointsValue ?? null,
      currencyValueCents: def.currencyValueCents ?? null,
      createdByMemberId: parent.id,
    });
    for (const memberId of def.members) {
      await db.insert(choreAssignments).values({
        id: randomUUID(),
        choreId,
        memberId,
        recurrence: def.recurrence,
        recurrenceDays: def.recurrenceDays ? JSON.stringify(def.recurrenceDays) : null,
      });
    }
    // A few days of completion history for the first assigned member, so
    // the chores page and dashboard "done today" states have something to
    // show instead of everything looking untouched.
    const historyMember = def.members[0];
    for (const offset of [0, -1, -2]) {
      await db.insert(choreCompletions).values({
        id: randomUUID(),
        choreId,
        completedByMemberId: historyMember,
        completedOn: addDays(today, offset),
        rewardType: def.pointsValue != null ? "points" : "currency",
        rewardAmount: def.pointsValue ?? def.currencyValueCents ?? 0,
      });
    }
  }

  // Rewards + one redemption, so the bank balance isn't just a raw sum of
  // chore completions.
  const rewardDefs = [
    { name: "30 min extra screen time", icon: "🎮", costType: "points" as const, cost: 20 },
    { name: "Pick tonight's movie", icon: "🎬", costType: "points" as const, cost: 30 },
    { name: "Ice cream trip", icon: "🍦", costType: "currency" as const, cost: 500 },
  ];
  const rewardIds: string[] = [];
  for (const def of rewardDefs) {
    const rewardId = randomUUID();
    rewardIds.push(rewardId);
    await db.insert(rewards).values({
      id: rewardId,
      name: def.name,
      costType: def.costType,
      cost: def.cost,
      icon: def.icon,
      createdByMemberId: parent.id,
    });
  }
  await db.insert(bankTransactions).values({
    id: randomUUID(),
    memberId: kid1.id,
    currency: "points",
    amount: -rewardDefs[0].cost,
    transactionType: "redemption",
    rewardId: rewardIds[0],
    note: null,
    recordedByMemberId: parent.id,
  });

  // Meal plan for the current week — a couple of recipe nights, a
  // leftovers night, and a freeform "eating out" night.
  const seededRecipes = await db.select().from(recipes).limit(6);
  if (seededRecipes.length >= 3) {
    const weekStart = currentWeekStart();
    const planId = randomUUID();
    await db.insert(mealPlans).values({ id: planId, weekStart, createdBy: demoUserId });

    const dinnerEntryId = randomUUID();
    await db.insert(mealPlanEntries).values([
      {
        id: dinnerEntryId,
        planId,
        recipeId: seededRecipes[0].id,
        dayOfWeek: 0,
        mealSlot: "dinner",
        entryKind: "recipe",
      },
      {
        id: randomUUID(),
        planId,
        recipeId: seededRecipes[1].id,
        dayOfWeek: 2,
        mealSlot: "dinner",
        entryKind: "recipe",
      },
      {
        id: randomUUID(),
        planId,
        recipeId: null,
        dayOfWeek: 3,
        mealSlot: "dinner",
        entryKind: "leftovers",
        leftoverSourceEntryId: dinnerEntryId,
      },
      {
        id: randomUUID(),
        planId,
        recipeId: seededRecipes[2].id,
        dayOfWeek: 4,
        mealSlot: "dinner",
        entryKind: "recipe",
      },
      {
        id: randomUUID(),
        planId,
        recipeId: null,
        dayOfWeek: 5,
        mealSlot: "dinner",
        entryKind: "freeform",
        freeformLabel: "Eating out",
      },
    ]);
  }

  // Standalone calendar events across the week, assigned to different
  // members so the calendar's per-person color-coding has something to show.
  await db.insert(calendarEvents).values([
    {
      id: randomUUID(),
      title: "Soccer practice",
      startAt: `${addDays(today, 1)}T17:00:00`,
      endAt: `${addDays(today, 1)}T18:00:00`,
      assignedMemberId: kid1.id,
      createdByMemberId: parent.id,
    },
    {
      id: randomUUID(),
      title: "Dentist appointment",
      startAt: `${addDays(today, 3)}T09:30:00`,
      endAt: `${addDays(today, 3)}T10:15:00`,
      assignedMemberId: kid2.id,
      createdByMemberId: parent.id,
    },
    {
      id: randomUUID(),
      title: "Piano lesson",
      startAt: `${addDays(today, 4)}T16:00:00`,
      endAt: `${addDays(today, 4)}T16:45:00`,
      assignedMemberId: kid1.id,
      createdByMemberId: parent.id,
    },
  ]);

  // Tasks — plain adult to-dos, distinct from chores; one due soon enough
  // to show up as a synthesized "due soon" notification.
  await db.insert(tasks).values([
    {
      id: randomUUID(),
      title: "Return library books",
      dueAt: `${addDays(today, 1)}T18:00:00`,
      assignedMemberId: parent.id,
      createdByMemberId: parent.id,
    },
    {
      id: randomUUID(),
      title: "Schedule car maintenance",
      dueAt: `${addDays(today, 5)}T12:00:00`,
      assignedMemberId: parent.id,
      createdByMemberId: parent.id,
    },
  ]);

  // A couple of persisted notifications, so the bell isn't empty on first
  // login.
  await emitNotification({
    memberId: parent.id,
    type: "chore_completed",
    title: `${kid1.name} completed "Make bed"`,
    linkHref: "/chores",
  });
  await emitNotification({
    memberId: kid1.id,
    type: "reward_redeemed",
    title: `You redeemed "${rewardDefs[0].name}"`,
    linkHref: "/rewards",
  });

  await provisionDefaultLayouts();

  console.log("Demo data seeded.");
  console.log(`Log in with username "${DEMO_USERNAME}" and password "${DEMO_PASSWORD}".`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  seedDemo().then(() => process.exit(0));
}
