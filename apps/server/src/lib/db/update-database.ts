import { closeSync, fsyncSync, mkdirSync, openSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import Database from "better-sqlite3";
import { readMigrationFiles } from "drizzle-orm/migrator";

const HELP_URL = "https://kyletaylored.github.io/home-cms/self-hosting/docker-compose/#update-errors";
const COPIES_TO_KEEP = 3;

/** An update that didn't happen. The message is complete and written for whoever runs the server. */
export class DatabaseUpdateError extends Error {
  constructor(lines: string[], cause?: unknown) {
    super(["Home CMS can't start: " + lines[0], ...lines.slice(1), `Help: ${HELP_URL}`].join("\n"), { cause });
    this.name = "DatabaseUpdateError";
  }
}

const reasonFrom = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** When the newest applied migration was generated, which is how Drizzle orders them. Null when there is none. */
function lastApplied(sqlite: Database.Database): number | null {
  const row = sqlite.prepare("SELECT max(created_at) AS last FROM __drizzle_migrations").get() as { last: number | null };
  return row.last === null ? null : Number(row.last);
}

/** Rows pointing at a missing row, counted per pair of tables. Row ids and key ids change when a table is rebuilt. */
function brokenLinks(sqlite: Database.Database): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { table, parent } of sqlite.pragma("foreign_key_check") as { table: string; parent: string }[]) {
    const link = `${table} to ${parent}`;
    counts.set(link, (counts.get(link) ?? 0) + 1);
  }
  return counts;
}

const copiesFolder = (database: string) => join(dirname(database), "backups");
const copyPrefix = (database: string) => `${basename(database, extname(database))}-before-update-`;

function flushToDisk(path: string, flags: string) {
  const file = openSync(path, flags);
  try {
    fsyncSync(file);
  } finally {
    closeSync(file);
  }
}

/** Deletes a file that is no longer needed. Something else may hold it open, which mustn't hide the real error. */
function discard(path: string) {
  try {
    rmSync(path, { force: true });
  } catch (error) {
    console.warn(`Couldn't delete ${path}: ${reasonFrom(error)}`);
  }
}

/**
 * Saves a consistent copy of the database next to it. Call it while holding the write lock, so the copy is exactly
 * what the update starts from. Names carry the time, so a copy never replaces an earlier one. It stays `.partial`
 * until the update is done: a server that is killed and restarted over and over then clears its own leftovers here,
 * instead of filling the disk or pushing out older copies.
 */
function saveCopy(database: string): { partial: string; final: string } {
  const folder = copiesFolder(database);
  const time = new Date().toISOString().replace(/[:.]/g, "-");
  const copy = join(folder, `${copyPrefix(database)}${time}.db`);
  const unfinished = `${copy}.partial`;
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) {
    if (name.startsWith(copyPrefix(database)) && name.endsWith(".partial")) discard(join(folder, name));
  }
  try {
    // SQLite can't VACUUM inside a transaction, so a second connection does it. Unlike copying the file, this
    // includes what is still in the write-ahead log.
    const source = new Database(database, { readonly: true });
    try {
      source.prepare("VACUUM INTO ?").run(unfinished);
    } finally {
      source.close();
    }
    const check = new Database(unfinished, { readonly: true });
    try {
      const result = check.pragma("integrity_check", { simple: true });
      if (result !== "ok") throw new Error(`the copy is damaged: ${String(result)}`);
    } finally {
      check.close();
    }
    // SQLite doesn't flush the file VACUUM INTO writes, and the copy is only useful if it survives a power cut.
    flushToDisk(unfinished, "r+");
    if (process.platform !== "win32") flushToDisk(folder, "r"); // Windows can't open a folder
  } catch (error) {
    discard(unfinished);
    throw error;
  }
  return { partial: unfinished, final: copy };
}

/** Keeps the copy just made, whatever the clock says, and the newest of the others. */
function removeOldCopies(database: string, justMade: string) {
  const folder = copiesFolder(database);
  const others = readdirSync(folder)
    .filter((name) => name.startsWith(copyPrefix(database)) && name.endsWith(".db") && name !== basename(justMade))
    .sort()
    .reverse();
  for (const old of others.slice(COPIES_TO_KEEP - 1)) rmSync(join(folder, old), { force: true });
}

/**
 * Brings the database up to this version's schema: all pending migrations, or none of them.
 *
 * Replaces Drizzle's `migrate()`, which can lose data. It runs migrations inside a transaction, where SQLite ignores
 * the `PRAGMA foreign_keys=OFF` that drizzle-kit writes, so rebuilding a table (`DROP TABLE`) deletes every row that
 * points at it with `ON DELETE CASCADE`. Here foreign keys go off before the transaction opens, and the links are
 * checked before it is kept. The bookkeeping table is the same one Drizzle uses.
 */
export function updateDatabase(
  sqlite: Database.Database,
  { migrationsFolder, appVersion }: { migrationsFolder: string; appVersion: string }
) {
  const migrations = readMigrationFiles({ migrationsFolder });
  const pendingAfter = (last: number | null) => migrations.filter((m) => last === null || m.folderMillis > last);

  const hasData =
    sqlite
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> '__drizzle_migrations'")
      .get() !== undefined;
  sqlite.exec("CREATE TABLE IF NOT EXISTS __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)");

  const last = lastApplied(sqlite);
  const newest = Math.max(...migrations.map((m) => m.folderMillis));
  const database = resolve(sqlite.name);
  if (last !== null && last > newest) {
    throw new DatabaseUpdateError([
      `this database was last used by a newer version of Home CMS than this one (${appVersion}).`,
      "Nothing was changed. Run the newer version again,",
      `or restore a copy from before the update. Copies are in ${copiesFolder(database)}.`,
    ]);
  }
  if (pendingAfter(last).length === 0) return;

  console.log(`Updating the database for version ${appVersion}...`);
  let copy: ReturnType<typeof saveCopy> | null = null;
  const foreignKeys = sqlite.pragma("foreign_keys", { simple: true });
  sqlite.pragma("foreign_keys = OFF");
  try {
    sqlite
      .transaction(() => {
        // Read again now that the database is locked: another process may have just updated it.
        const pending = pendingAfter(lastApplied(sqlite));
        if (pending.length === 0) return;
        if (hasData && !sqlite.memory) {
          try {
            copy = saveCopy(database);
          } catch (error) {
            throw new DatabaseUpdateError(
              [
                `it couldn't save a copy of the database before updating it to version ${appVersion} (${reasonFrom(error)}).`,
                "Nothing was changed. Check that the data folder can be written and has room for a second copy of the database.",
              ],
              error
            );
          }
        }
        const before = brokenLinks(sqlite);
        for (const migration of pending) {
          for (const statement of migration.sql) sqlite.exec(statement);
          sqlite
            .prepare("INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)")
            .run(migration.hash, migration.folderMillis);
        }
        const broken = [...brokenLinks(sqlite)].filter(([link, count]) => count > (before.get(link) ?? 0));
        if (broken.length > 0) {
          throw new Error(`it would leave broken links from ${broken.map(([link]) => link).join(", ")}`);
        }
      })
      .immediate();
  } catch (error) {
    // The database is unchanged, so this copy adds nothing, and one per restart would fill the disk.
    if (copy) discard((copy as ReturnType<typeof saveCopy>).partial);
    if (error instanceof DatabaseUpdateError) throw error;
    if (String((error as { code?: string }).code).startsWith("SQLITE_BUSY")) {
      throw new DatabaseUpdateError(
        [
          `the database needs updating for version ${appVersion}, but something else is using it.`,
          "Nothing was changed. Stop any other copy of Home CMS that uses this data folder, then start this one again.",
        ],
        error
      );
    }
    throw new DatabaseUpdateError(
      [
        `updating the database for version ${appVersion} failed (${reasonFrom(error)}).`,
        "The update was undone, so your data is as it was. To keep using Home CMS, go back to the version you ran before.",
      ],
      error
    );
  } finally {
    sqlite.pragma(`foreign_keys = ${foreignKeys}`);
  }

  if (!copy) return;
  const { partial, final } = copy as ReturnType<typeof saveCopy>;
  try {
    renameSync(partial, final);
    console.log(`Updated the database. A copy from before the update is at ${final}`);
    removeOldCopies(database, final);
  } catch (error) {
    console.warn(`Updated the database, but couldn't tidy up the copies in ${copiesFolder(database)}: ${reasonFrom(error)}`);
  }
}
