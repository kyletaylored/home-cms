"use server";

import { ApplyStarterPacksSchema, DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db/client";
import { users, familyMembers } from "@/lib/db/schema";
import { SETTING_KEYS } from "@/lib/db/schema";
import { setSetting, isSetupComplete } from "@/lib/db/settings";
import { applyStarterPacks } from "@/lib/starter-packs/apply";
import { hashPassword } from "@/lib/auth/password";

export async function completeSetup(formData: FormData): Promise<void> {
  // The real safety net against re-running the wizard against a live
  // household — independent of the (setup)/setup/layout.tsx redirect guard,
  // which only protects normal page navigation, not a form already loaded
  // in a stale tab/cached page. Without this, resubmitting would insert a
  // second admin user and silently overwrite the real household name.
  if (await isSetupComplete()) {
    throw new Error("Setup has already been completed for this household.");
  }

  const householdName = String(formData.get("householdName") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!householdName || !name || !username || password.length < 8) {
    throw new Error("All fields are required and password must be at least 8 characters");
  }

  const userId = randomUUID();
  const passwordHash = await hashPassword(password);
  await db.insert(users).values({
    id: userId,
    name,
    username,
    passwordHash,
    role: "admin",
    email: email || null,
  });

  // Every login-capable user also gets a household roster entry, so
  // authorship (recipes, ratings, and future chores) always has someone to
  // attribute to.
  const memberId = randomUUID();
  await db.insert(familyMembers).values({
    id: memberId,
    name,
    isKid: 0,
    avatarColor: DEFAULT_MEMBER_COLOR,
    userId,
  });

  await setSetting(SETTING_KEYS.HOUSEHOLD_NAME, householdName);
  await setSetting(SETTING_KEYS.SETUP_COMPLETE, "1");

  // Last, and never fatal: the account already works, and packs can be added later from each screen.
  const packs = formData.get("starterPacks");
  if (!packs) return;
  try {
    const parsed = ApplyStarterPacksSchema.safeParse(JSON.parse(String(packs)));
    if (parsed.success) await applyStarterPacks(parsed.data.packs, memberId);
  } catch (error) {
    console.error("Couldn't add the starter packs during setup", error);
  }
}
