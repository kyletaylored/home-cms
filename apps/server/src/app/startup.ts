import { runMigrationsOrExit } from "@/lib/db/migrate";
import { seedCatalog, seedDashboardWidgetDefinitions } from "@/lib/db/seed-catalog";
import { seedRecipes } from "@/lib/db/seed-recipes";
import { backfillAdminFamilyMembers } from "@/lib/db/backfill";
import { backfillMemberAvoidances } from "@/lib/db/seed-groups";
import { provisionDefaultLayouts } from "@/lib/dashboard/provisionDefaultLayout";
import { startSyncTimer } from "@/lib/calendar/syncEngine";
import { APP_VERSION } from "@/lib/version";

export async function runStartup() {
  runMigrationsOrExit();
  await seedCatalog();
  await seedRecipes();
  await backfillMemberAvoidances();
  await seedDashboardWidgetDefinitions();
  await backfillAdminFamilyMembers();
  await provisionDefaultLayouts();
  // No-ops per cycle if GCAL_ENABLED isn't set or no account has linked
  // Google Calendar yet — cheap to always start, not worth conditioning on
  // settings that can change at runtime via the Settings page.
  startSyncTimer();
  console.log(`Home CMS server ready — version ${APP_VERSION}`);
}
