import { pathToFileURL } from "node:url";
import { APP_VERSION } from "@/lib/version";
import { db } from "./client";
import { DatabaseUpdateError, updateDatabase } from "./update-database";

export function runMigrations() {
  updateDatabase(db.$client, { migrationsFolder: "./drizzle", appVersion: APP_VERSION });
}

/**
 * Stops the server when the database can't be updated. Without this, Next.js keeps running after the failed
 * startup hook and answers every request with a 500.
 */
export function runMigrationsOrExit() {
  try {
    runMigrations();
  } catch (error) {
    console.error(error instanceof DatabaseUpdateError ? error.message : error);
    process.exit(1);
  }
}

// ESM equivalent of the CJS `require.main === module` check — true only
// when this file is the actual entry point (`tsx src/lib/db/migrate.ts`),
// not when some other module imports `runMigrations` from it (e.g. the
// test setup).
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  runMigrationsOrExit();
  console.log("Migrations complete");
}
