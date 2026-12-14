// Deletes the SQLite database at DATABASE_PATH (default ./data/demo.db; the e2e
// harness points it at ./data/e2e.db) (and its -wal/-shm/-journal siblings) so
// `demo:reset` can re-migrate and re-seed from scratch. Deliberately does not
// import the db client, which opens DATABASE_PATH at import time.
import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { assertThrowawayDatabase } from "./demo-guard";

const demoPath = process.env.DATABASE_PATH ?? "./data/demo.db";
assertThrowawayDatabase(demoPath);

mkdirSync(dirname(demoPath), { recursive: true });
for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  try {
    rmSync(demoPath + suffix, { force: true });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "EPERM" && code !== "EBUSY") throw error;
    // Windows won't delete a file another process has open.
    console.error(`Can't delete ${demoPath + suffix}: it's in use. Stop the server using it, then run this again.`);
    process.exit(1);
  }
}
console.log(`Removed ${demoPath} (and any -wal/-shm/-journal files)`);
