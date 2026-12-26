import { readdirSync, unlinkSync } from "node:fs";
import { db } from "./client";
import {
  users,
  refreshTokens,
  recipes,
  ingredientCatalog,
  ingredientGroups,
  ingredientGroupMemberships,
  recipeComponents,
  ingredients,
  mealRatings,
  mealPlans,
  mealPlanEntries,
  familyMembers,
  memberAvoidances,
  kidsPicks,
  shoppingListChecks,
  settings,
  scheduledJobs,
  devices,
  devicePairingCodes,
  DEFAULT_SETTINGS,
} from "./schema";
import { backfillAdminFamilyMembers } from "./backfill";
import { UPLOADS_DIR, AVATAR_UPLOADS_DIR, MEMBER_AVATAR_UPLOADS_DIR } from "@/lib/images/uploads";
import { clearJobRunnerAnchors } from "@/lib/jobs/runner";

export type FactoryResetMode = "data-only" | "full";

function emptyDir(dir: string): void {
  let files: string[];
  try {
    files = readdirSync(dir);
  } catch {
    return; // directory doesn't exist yet — nothing to clear
  }
  for (const file of files) unlinkSync(`${dir}/${file}`);
}

// Deletion order matters: several foreign keys added via later ALTER TABLE
// migrations lost their ON DELETE action (a SQLite limitation — see the
// comments in the users/family-members DELETE routes), and meal_plan_entries
// -> recipes and ingredients -> ingredient_catalog are plain RESTRICT-style
// (no action) by design. Deleting children before parents avoids relying on
// any cascade at all.
async function wipeHouseholdData(): Promise<void> {
  await db.delete(kidsPicks);
  await db.delete(shoppingListChecks);
  await db.delete(mealPlanEntries);
  await db.delete(mealPlans);
  await db.delete(mealRatings);
  await db.delete(ingredients);
  await db.delete(recipeComponents);
  await db.delete(recipes);
  await db.delete(memberAvoidances);
  await db.delete(ingredientGroupMemberships);
  await db.delete(ingredientCatalog);
  await db.delete(ingredientGroups);
  await db.delete(familyMembers);

  emptyDir(UPLOADS_DIR);
  emptyDir(AVATAR_UPLOADS_DIR);
  emptyDir(MEMBER_AVATAR_UPLOADS_DIR);
}

// Wipes recipes, meal plans, family members, and their uploaded images —
// keeps logins and settings (API keys, Google/OTel/RUM config) intact, so
// the household starts over without redoing setup or re-entering integrations.
export async function factoryResetDataOnly(): Promise<void> {
  await wipeHouseholdData();
  await backfillAdminFamilyMembers();
}

// Paired kitchen screens stay paired, like logins, so they show the emptied household.
// Everything data-only does, plus wipes every login and setting — genuinely
// back to a first-boot install. The next page load lands on /setup.
export async function factoryResetFull(): Promise<void> {
  await wipeHouseholdData();
  await db.delete(devicePairingCodes);
  await db.delete(devices);
  await db.delete(refreshTokens);
  await db.delete(users);
  await db.delete(scheduledJobs);
  clearJobRunnerAnchors();
  await db.delete(settings);
  await db.insert(settings).values(DEFAULT_SETTINGS);
}

export async function runFactoryReset(mode: FactoryResetMode): Promise<void> {
  if (mode === "full") {
    await factoryResetFull();
  } else {
    await factoryResetDataOnly();
  }
}
