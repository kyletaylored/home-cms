// Imported first by seed-demo.ts, so the guard runs before ./client opens (and WAL-converts) the database.
// ESM evaluates imports in order, ahead of the importing module's own code.
import { assertThrowawayDatabase } from "./demo-guard";

assertThrowawayDatabase(process.env.DATABASE_PATH ?? "./data/home-cms.db");
