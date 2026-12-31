import { runMigrationsOrExit } from "@/lib/db/migrate";
import { seedCatalog, seedDashboardWidgetDefinitions } from "@/lib/db/seed-catalog";
import { seedSettings } from "@/lib/db/seed-recipes";
import { backfillAdminFamilyMembers } from "@/lib/db/backfill";
import { backfillMemberAvoidances } from "@/lib/db/seed-groups";
import { provisionDefaultLayouts } from "@/lib/dashboard/provisionDefaultLayout";
import { startJobRunner } from "@/lib/jobs/runner";
import { notifyVersionChange } from "@/lib/notifications/jobs";
import { APP_VERSION } from "@/lib/version";

export async function runStartup() {
  runMigrationsOrExit();
  await seedCatalog();
  await seedSettings();
  await backfillMemberAvoidances();
  await seedDashboardWidgetDefinitions();
  await backfillAdminFamilyMembers();
  await provisionDefaultLayouts();
  await notifyVersionChange(APP_VERSION);
  // Single runner for all code-defined background jobs (calendar sync, clean-up,
  // and future scheduled backups). Calendar sync still no-ops when disabled or unlinked.
  await startJobRunner();
  console.log(`Home CMS server ready — version ${APP_VERSION}`);
}
