import { describe, it, expect, beforeEach, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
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

describe("factoryResetDataOnly", () => {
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
