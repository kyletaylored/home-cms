import { describe, it, expect, beforeEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { eq, getTableName, is } from "drizzle-orm";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import {
  users,
  refreshTokens,
  recipes,
  familyMembers,
  mealPlans,
  shoppingListChecks,
  settings,
  SETTING_KEYS,
  DEFAULT_SETTINGS,
} from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { hashPassword } from "@/lib/auth/password";
import { storeGeminiKey, retrieveGeminiKey } from "@/lib/ai/gemini";
import { UPLOADS_DIR, AVATAR_UPLOADS_DIR, MEMBER_AVATAR_UPLOADS_DIR } from "@/lib/images/uploads";
import { createRecipe, createFamilyMember, createPlan, createCatalogItem } from "@/test/fixtures";
import { factoryResetDataOnly, factoryResetFull, runFactoryReset } from "./factory-reset";

vi.stubEnv("ENCRYPTION_KEY", "e".repeat(64));

async function createLoginUser(role = "admin") {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: `Reset ${role}`,
    username: `reset-${id.slice(0, 8)}`,
    passwordHash: await hashPassword("pw"),
    role,
  });
  // Mirrors the setup wizard: every login has a linked roster entry.
  const memberId = randomUUID();
  await db.insert(familyMembers).values({ id: memberId, name: `Reset ${role}`, isKid: 0, userId: id });
  return { id, memberId };
}

async function addRefreshToken(userId: string) {
  const token = randomUUID().replace(/-/g, "");
  await db.insert(refreshTokens).values({
    token,
    userId,
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  });
  return token;
}

async function refreshRowExists(token: string) {
  return (await db.select().from(refreshTokens).where(eq(refreshTokens.token, token))).length > 0;
}

async function userExists(id: string) {
  return (await db.select().from(users).where(eq(users.id, id))).length > 0;
}

async function recipeExists(id: string) {
  return (await db.select().from(recipes).where(eq(recipes.id, id))).length > 0;
}

async function memberExists(id: string) {
  return (await db.select().from(familyMembers).where(eq(familyMembers.id, id))).length > 0;
}

function seedUploadFiles() {
  mkdirSync(UPLOADS_DIR, { recursive: true });
  mkdirSync(AVATAR_UPLOADS_DIR, { recursive: true });
  mkdirSync(MEMBER_AVATAR_UPLOADS_DIR, { recursive: true });
  writeFileSync(`${UPLOADS_DIR}/${randomUUID()}-1.jpg`, "img");
  writeFileSync(`${AVATAR_UPLOADS_DIR}/${randomUUID()}-1.png`, "img");
  writeFileSync(`${MEMBER_AVATAR_UPLOADS_DIR}/${randomUUID()}-1.png`, "img");
}

beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", "e".repeat(64));
});

const ALL_TABLES = Object.values(schema).flatMap((value: unknown) => (is(value, SQLiteTable) ? [value] : []));

/** Puts one row in every table, whatever its columns are, so a table added later is covered without changing this. */
function fillEveryTable() {
  const sqlite = db.$client;
  sqlite.pragma("foreign_keys = OFF"); // the rows don't refer to each other
  sqlite.pragma("ignore_check_constraints = ON");
  try {
    for (const table of ALL_TABLES) {
      const columns = getTableConfig(table).columns.filter((c) => c.primary || (c.notNull && !c.hasDefault));
      const values = columns.map((c) => (c.getSQLType() === "integer" ? 1 : `fill-${randomUUID()}`));
      sqlite
        .prepare(
          `INSERT INTO "${getTableName(table)}" (${columns.map((c) => `"${c.name}"`).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
        )
        .run(...values);
    }
  } finally {
    sqlite.pragma("foreign_keys = ON");
    sqlite.pragma("ignore_check_constraints = OFF");
  }
}

async function tablesWithRows() {
  const names: string[] = [];
  for (const table of ALL_TABLES) {
    if ((await db.select().from(table)).length > 0) names.push(getTableName(table));
  }
  return names.sort();
}

describe("every table", () => {
  // A new table that fails here belongs in one of the two lists in factory-reset.ts, or, if it is part of the app and
  // holds nothing of the household's, in the expected list below.
  it("is emptied by a full reset, except the app's own widget list and the default settings", async () => {
    fillEveryTable();
    expect(await tablesWithRows()).toHaveLength(ALL_TABLES.length);
    await factoryResetFull();
    expect(await tablesWithRows()).toEqual(["dashboard_widget_definitions", "settings"]);
  });

  it.each(["data-only", "full"] as const)("%s reset deletes rows that refer to each other", async (mode) => {
    const admin = await createLoginUser();
    const kid = await createFamilyMember(`Kid ${randomUUID()}`, 1);
    const [choreId, rewardId, listId, eventId] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const by = { createdByMemberId: admin.memberId };
    await db.insert(schema.devices).values({ id: randomUUID(), name: "Kitchen", addedByMemberId: admin.memberId });
    await db.insert(schema.chores).values({ id: choreId, name: "Dishes", pointsValue: 1, ...by });
    await db.insert(schema.choreAssignments).values({ id: randomUUID(), choreId, memberId: kid });
    await db.insert(schema.choreCompletions).values({
      id: randomUUID(),
      choreId,
      completedByMemberId: kid,
      completedOn: "2026-01-01",
      rewardType: "points",
      rewardAmount: 1,
    });
    await db.insert(schema.rewards).values({ id: rewardId, name: "Film", costType: "points", cost: 1, ...by });
    await db.insert(schema.bankTransactions).values({
      id: randomUUID(),
      memberId: kid,
      currency: "points",
      amount: -1,
      transactionType: "redemption",
      rewardId,
      recordedByMemberId: admin.memberId,
    });
    await db.insert(schema.lists).values({ id: listId, name: "Packing", ...by });
    await db.insert(schema.listItems).values({ id: randomUUID(), listId, label: "Socks", addedByMemberId: kid });
    await db.insert(schema.tasks).values({ id: randomUUID(), title: "Call", assignedMemberId: kid, ...by });
    await db.insert(schema.calendarEvents).values({
      id: eventId,
      title: "Play",
      startAt: "2026-01-01T10:00:00",
      endAt: "2026-01-01T11:00:00",
      assignedMemberId: kid,
      ...by,
    });
    await db
      .insert(schema.calendarSyncConflicts)
      .values({ id: randomUUID(), calendarEventId: eventId, keptSide: "local", discardedSnapshot: "{}" });

    await runFactoryReset(mode);
    const left = await tablesWithRows();
    for (const name of ["chores", "chore_completions", "rewards", "bank_transactions", "lists", "tasks", "calendar_events"]) {
      expect(left).not.toContain(name);
    }
    expect(left.includes("devices")).toBe(mode === "data-only");
    await factoryResetFull();
  });

  it("is emptied by a data-only reset, except logins, kitchen screens and settings", async () => {
    fillEveryTable();
    await factoryResetDataOnly();
    expect(await tablesWithRows()).toEqual([
      "dashboard_widget_definitions",
      "device_pairing_codes",
      "devices",
      "family_members", // made again for each login
      "password_reset_tokens",
      "refresh_tokens",
      "scheduled_jobs",
      "settings",
      "users",
    ]);
    await factoryResetFull();
  });
});

describe("factoryResetDataOnly", () => {
  it("turns calendar sync off, so it can't bring the deleted events back", async () => {
    await setSetting(SETTING_KEYS.GCAL_ENABLED, "1");
    await factoryResetDataOnly();
    expect(await getSetting(SETTING_KEYS.GCAL_ENABLED)).toBe("0");
  });

  it("removes recipes, meal plans and family members (including kids)", async () => {
    const admin = await createLoginUser();
    const kid = randomUUID();
    await db.insert(familyMembers).values({ id: kid, name: "Kid", isKid: 1 });
    const recipeId = await createRecipe({ name: `Doomed ${randomUUID()}` });
    const planId = await createPlan("2031-01-06");
    const catalogId = await createCatalogItem(`Doomed Ing ${randomUUID().slice(0, 8)}`);
    await db.insert(shoppingListChecks).values({
      id: randomUUID(),
      weekStart: "2031-01-06",
      catalogId,
      checkedByMemberId: admin.memberId,
    });
    await factoryResetDataOnly();

    expect(await recipeExists(recipeId)).toBe(false);
    expect((await db.select().from(mealPlans).where(eq(mealPlans.id, planId))).length).toBe(0);
    expect((await db.select().from(shoppingListChecks)).length).toBe(0);
    expect(await memberExists(kid)).toBe(false);
    expect(await memberExists(admin.memberId)).toBe(false);
  });

  it("keeps login accounts and their refresh tokens", async () => {
    const admin = await createLoginUser();
    const token = await addRefreshToken(admin.id);
    await factoryResetDataOnly();
    expect(await userExists(admin.id)).toBe(true);
    expect(await refreshRowExists(token)).toBe(true);
  });

  it("recreates exactly one linked roster entry per login account", async () => {
    const admin = await createLoginUser();
    await factoryResetDataOnly();
    const linked = await db.select().from(familyMembers).where(eq(familyMembers.userId, admin.id));
    expect(linked).toHaveLength(1);
    expect(linked[0]!.id).not.toBe(admin.memberId);
    expect(linked[0]!.name).toBe(`Reset admin`);
  });

  it("is idempotent: a second run does not duplicate roster entries", async () => {
    const admin = await createLoginUser();
    await factoryResetDataOnly();
    await factoryResetDataOnly();
    const linked = await db.select().from(familyMembers).where(eq(familyMembers.userId, admin.id));
    expect(linked).toHaveLength(1);
  });

  it("keeps settings, including encrypted integration keys", async () => {
    await createLoginUser();
    const plaintext = `gem-${randomUUID()}`;
    await storeGeminiKey(plaintext);
    await setSetting(SETTING_KEYS.HOUSEHOLD_NAME, "Keep Me Household");

    await factoryResetDataOnly();

    expect(await getSetting(SETTING_KEYS.HOUSEHOLD_NAME)).toBe("Keep Me Household");
    expect(await retrieveGeminiKey()).toBe(plaintext);
  });

  it("empties the recipe and avatar upload directories", async () => {
    await createLoginUser();
    seedUploadFiles();
    await factoryResetDataOnly();
    expect(readdirSync(UPLOADS_DIR)).toHaveLength(0);
    expect(readdirSync(AVATAR_UPLOADS_DIR)).toHaveLength(0);
    expect(readdirSync(MEMBER_AVATAR_UPLOADS_DIR)).toHaveLength(0);
  });

  it("does not throw when the upload directories do not exist yet", async () => {
    await createLoginUser();
    rmSync(UPLOADS_DIR, { recursive: true, force: true });
    rmSync(AVATAR_UPLOADS_DIR, { recursive: true, force: true });
    rmSync(MEMBER_AVATAR_UPLOADS_DIR, { recursive: true, force: true });
    await expect(factoryResetDataOnly()).resolves.toBeUndefined();
  });
});

describe("factoryResetFull", () => {
  it("removes every login account and all refresh tokens", async () => {
    const admin = await createLoginUser();
    const token = await addRefreshToken(admin.id);
    await factoryResetFull();
    expect(await userExists(admin.id)).toBe(false);
    expect(await refreshRowExists(token)).toBe(false);
  });

  it("removes recipes and family members like data-only does", async () => {
    await createLoginUser();
    const memberId = await createFamilyMember(`Gone ${randomUUID()}`, 1);
    const recipeId = await createRecipe({ name: `Gone ${randomUUID()}` });
    await factoryResetFull();
    expect(await memberExists(memberId)).toBe(false);
    expect(await recipeExists(recipeId)).toBe(false);
  });

  it("wipes all settings (including API keys) and restores the first-boot defaults", async () => {
    await createLoginUser();
    await storeGeminiKey(`gem-${randomUUID()}`);
    await setSetting(SETTING_KEYS.HOUSEHOLD_NAME, "Custom Name");
    await setSetting(SETTING_KEYS.SETUP_COMPLETE, "1");

    await factoryResetFull();

    expect(await retrieveGeminiKey()).toBeNull();
    expect(await getSetting(SETTING_KEYS.GEMINI_API_KEY_ENC)).toBeNull();
    expect(await getSetting(SETTING_KEYS.HOUSEHOLD_NAME)).toBe("Our Family");
    expect(await getSetting(SETTING_KEYS.SETUP_COMPLETE)).toBe("0");

    const all = await db.select().from(settings);
    expect(all.map((r) => r.key).sort()).toEqual(DEFAULT_SETTINGS.map((d) => d.key).sort());
  });

  it("empties upload directories", async () => {
    seedUploadFiles();
    await factoryResetFull();
    expect(readdirSync(UPLOADS_DIR)).toHaveLength(0);
    expect(readdirSync(AVATAR_UPLOADS_DIR)).toHaveLength(0);
    expect(readdirSync(MEMBER_AVATAR_UPLOADS_DIR)).toHaveLength(0);
  });

  it("does not recreate a roster entry for the deleted admin", async () => {
    const admin = await createLoginUser();
    await factoryResetFull();
    const linked = await db.select().from(familyMembers).where(eq(familyMembers.userId, admin.id));
    expect(linked).toHaveLength(0);
  });
});

describe("runFactoryReset", () => {
  it("dispatches 'data-only' to the data-only reset (keeps users)", async () => {
    const admin = await createLoginUser();
    await runFactoryReset("data-only");
    expect(await userExists(admin.id)).toBe(true);
  });

  it("dispatches 'full' to the full reset (removes users)", async () => {
    const admin = await createLoginUser();
    await runFactoryReset("full");
    expect(await userExists(admin.id)).toBe(false);
  });
});
