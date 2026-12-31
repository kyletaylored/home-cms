import { readdirSync, unlinkSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db } from "./client";
import {
  users,
  refreshTokens,
  passwordResetTokens,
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
  chores,
  choreAssignments,
  choreCompletions,
  rewards,
  bankTransactions,
  lists,
  listItems,
  polls,
  pollOptions,
  pollVoters,
  photos,
  tasks,
  calendarEvents,
  calendarSyncConflicts,
  googleCalendarSyncState,
  calendarViewPreferences,
  dashboardLayouts,
  dashboardLayoutWidgets,
  uiPreferences,
  notifications,
  notificationPreferences,
  settings,
  scheduledJobs,
  devices,
  devicePairingCodes,
  mcpConnections,
  assistantActions,
  DEFAULT_SETTINGS,
  SETTING_KEYS,
} from "./schema";
import { seedCatalog } from "./seed-catalog";
import { backfillAdminFamilyMembers } from "./backfill";
import { UPLOADS_DIR, AVATAR_UPLOADS_DIR, MEMBER_AVATAR_UPLOADS_DIR, PHOTO_UPLOADS_DIR } from "@/lib/images/uploads";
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

// Everything the household entered or that follows from it. Deletion order
// matters: several foreign keys added via later ALTER TABLE migrations lost
// their ON DELETE action (a SQLite limitation — see the comments in the
// users/family-members DELETE routes), and meal_plan_entries -> recipes and
// ingredients -> ingredient_catalog are plain RESTRICT-style (no action) by
// design. Deleting children before parents avoids relying on any cascade at
// all. factory-reset.test.ts fails when a new table is missing here.
const HOUSEHOLD_TABLES = [
  kidsPicks,
  shoppingListChecks,
  mealPlanEntries,
  mealPlans,
  mealRatings,
  ingredients,
  recipeComponents,
  recipes,
  memberAvoidances,
  ingredientGroupMemberships,
  ingredientCatalog,
  ingredientGroups,
  choreCompletions,
  choreAssignments,
  chores,
  bankTransactions,
  rewards,
  listItems,
  lists,
  pollVoters,
  pollOptions,
  polls,
  photos,
  tasks,
  calendarSyncConflicts,
  calendarEvents,
  googleCalendarSyncState,
  calendarViewPreferences,
  dashboardLayoutWidgets,
  dashboardLayouts,
  uiPreferences,
  notifications,
  notificationPreferences,
  assistantActions,
  mcpConnections,
  familyMembers,
];

const LOGIN_AND_SYSTEM_TABLES = [
  devicePairingCodes,
  devices,
  refreshTokens,
  passwordResetTokens,
  users,
  scheduledJobs,
  settings,
];

function emptyUploads(): void {
  emptyDir(UPLOADS_DIR);
  emptyDir(AVATAR_UPLOADS_DIR);
  emptyDir(MEMBER_AVATAR_UPLOADS_DIR);
  emptyDir(PHOTO_UPLOADS_DIR);
}

// Deletes everything the household entered, and its uploaded images. Keeps
// logins, paired kitchen screens and settings (API keys, Google/OTel/RUM
// config) intact, so the household starts over without redoing setup or
// re-entering integrations. Two-way calendar sync is turned off, or it would
// bring the deleted events back from Google. Nothing is deleted in Google.
export async function factoryResetDataOnly(): Promise<void> {
  db.transaction((tx) => {
    for (const table of HOUSEHOLD_TABLES) tx.delete(table).run();
    tx.update(settings).set({ value: "0" }).where(eq(settings.key, SETTING_KEYS.GCAL_ENABLED)).run();
  });
  // Before the files: a login without a family member is worse than a photo that can't be deleted.
  await backfillAdminFamilyMembers();
  emptyUploads();
}

// Everything data-only does, plus wipes every login and setting — genuinely
// back to a first-boot install. The next page load lands on /setup. Only the
// dashboard's list of available widgets stays: it is part of the app.
export async function factoryResetFull(): Promise<void> {
  db.transaction((tx) => {
    for (const table of [...HOUSEHOLD_TABLES, ...LOGIN_AND_SYSTEM_TABLES]) tx.delete(table).run();
    tx.insert(settings).values(DEFAULT_SETTINGS).run();
  });
  clearJobRunnerAnchors();
  emptyUploads();
}

export async function runFactoryReset(mode: FactoryResetMode): Promise<void> {
  if (mode === "full") {
    await factoryResetFull();
  } else {
    await factoryResetDataOnly();
  }
  // The built-in ingredients are part of the app: without this they only come back at the next start.
  await seedCatalog();
}
