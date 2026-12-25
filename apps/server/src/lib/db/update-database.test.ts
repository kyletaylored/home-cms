import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate as drizzleMigrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "./client";
import { runMigrationsOrExit } from "./migrate";
import { DatabaseUpdateError, updateDatabase } from "./update-database";

const REAL_MIGRATIONS = path.resolve("drizzle");
// The newest migration in the newest release. Move it on with each release, so the test below upgrades from it.
// Until a migration is added after it, that test has nothing to run.
const LAST_RELEASE = { version: "0.9.0-beta.3", migration: "0019_legal_yellowjacket" };

interface Entry {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints: boolean;
}
const journal = JSON.parse(readFileSync(path.join(REAL_MIGRATIONS, "meta/_journal.json"), "utf8")) as { entries: Entry[] };

let root: string;
let sqlite: Database.Database;

function open(name = "home-cms.db") {
  const database = new Database(path.join(root, name));
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  return database;
}

/** A migrations folder holding the real migrations up to `last`, followed by the given ones. */
function migrationsUpTo(last: string | null, ...extra: string[]) {
  const folder = mkdtempSync(path.join(root, "migrations-"));
  cpSync(REAL_MIGRATIONS, folder, { recursive: true });
  const entries = last === null ? [] : journal.entries.slice(0, journal.entries.findIndex((e) => e.tag === last) + 1);
  for (const [i, sql] of extra.entries()) {
    const tag = `9${i}_test`;
    writeFileSync(path.join(folder, `${tag}.sql`), sql);
    entries.push({ idx: entries.length, version: "6", when: (entries.at(-1)?.when ?? 0) + 1, tag, breakpoints: true });
  }
  writeFileSync(path.join(folder, "meta/_journal.json"), JSON.stringify({ ...journal, entries }));
  return folder;
}

const update = (migrationsFolder: string, database = sqlite) =>
  updateDatabase(database, { migrationsFolder, appVersion: "9.9.9" });

function updateError(migrationsFolder: string): DatabaseUpdateError {
  try {
    update(migrationsFolder);
  } catch (error) {
    expect(error).toBeInstanceOf(DatabaseUpdateError);
    return error as DatabaseUpdateError;
  }
  throw new Error("expected the update to fail");
}

/** What drizzle-kit writes when a column changes in a way SQLite can't alter. */
const rebuild = (table: string, createSql: string) =>
  [
    "PRAGMA foreign_keys=OFF;",
    createSql.replace(/CREATE TABLE [`"]?\w+[`"]?/, `CREATE TABLE \`__new_${table}\``) + ";",
    `INSERT INTO \`__new_${table}\` SELECT * FROM \`${table}\`;`,
    `DROP TABLE \`${table}\`;`,
    `ALTER TABLE \`__new_${table}\` RENAME TO \`${table}\`;`,
    "PRAGMA foreign_keys=ON;",
  ].join("--> statement-breakpoint\n");

const tables = () =>
  sqlite
    .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> '__drizzle_migrations'")
    .all() as { name: string; sql: string }[];

const count = (table: string, database = sqlite) =>
  (database.prepare(`SELECT count(*) AS n FROM \`${table}\``).get() as { n: number }).n;

const counts = () => Object.fromEntries(tables().map(({ name }) => [name, count(name)]));

/** Every row of every table, so a link that was quietly set to null shows up too. */
const contents = () =>
  Object.fromEntries(tables().map(({ name }) => [name, sqlite.prepare(`SELECT * FROM \`${name}\` ORDER BY 1`).all()]));

const copies = () => (existsSync(path.join(root, "backups")) ? readdirSync(path.join(root, "backups")) : []);

/** A small household with rows on both sides of the links that delete their children. Uses migration 0006's columns. */
function addHousehold() {
  sqlite.exec(`
    INSERT INTO users (id, name, username, password_hash) VALUES ('u1', 'Sam', 'sam', 'x');
    INSERT INTO family_members (id, name, user_id) VALUES ('m1', 'Sam', 'u1'), ('m2', 'Kit', NULL);
    INSERT INTO recipes (id, name) VALUES ('r1', 'Soup');
    INSERT INTO recipe_components (id, recipe_id, role, label) VALUES ('rc1', 'r1', 'base', 'Base');
    INSERT INTO chores (id, name, points_value, created_by_member_id) VALUES ('c1', 'Dishes', 5, 'm1');
    INSERT INTO chore_completions (id, chore_id, completed_by_member_id, completed_on, reward_type, reward_amount)
      VALUES ('cc1', 'c1', 'm2', '2026-01-01', 'points', 5), ('cc2', 'c1', 'm2', '2026-01-02', 'points', 5);
  `);
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "home-cms-update-"));
  sqlite = open();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  if (sqlite.open) sqlite.close();
  rmSync(root, { recursive: true, force: true });
});

describe("migrations folder", () => {
  it("lists migrations in the order they were generated, or an older one would be skipped", () => {
    const times = journal.entries.map((e) => e.when);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBe(times.length);
  });
});

describe("updateDatabase", () => {
  it("sets up an empty database without saving a copy, and does nothing the second time", () => {
    update(REAL_MIGRATIONS);
    update(REAL_MIGRATIONS);
    expect(count("__drizzle_migrations")).toBe(journal.entries.length);
    expect(copies()).toEqual([]);
    expect(sqlite.pragma("foreign_keys", { simple: true })).toBe(1);
  });

  it("keeps chore history when the real migration 0010 rebuilds chores", () => {
    update(migrationsUpTo("0009_wandering_karen_page"));
    addHousehold();
    update(REAL_MIGRATIONS);
    expect(count("chores")).toBe(1);
    expect(count("chore_completions")).toBe(2);
  });

  it(`upgrades a database from ${LAST_RELEASE.version} without losing a row`, () => {
    update(migrationsUpTo(LAST_RELEASE.migration));
    addHousehold();
    const before = counts();
    update(REAL_MIGRATIONS);
    expect(counts()).toMatchObject(before);
  });

  it("preserves existing member_avoidances rows when migrating past 0017_quiet_metal_master", () => {
    update(migrationsUpTo("0017_quiet_metal_master"));
    addHousehold();
    sqlite.exec(`
      INSERT INTO member_avoidances (id, member_id, avoidance_value, reason, severity)
      VALUES
        ('a1', 'm2', 'dairy', 'allergy', 'avoid'),
        ('a2', 'm2', 'mystery spice', NULL, 'dislike');
    `);
    update(REAL_MIGRATIONS);
    const rows = sqlite
      .prepare("SELECT id, member_id, catalog_id, group_id, avoidance_value, reason, severity FROM member_avoidances ORDER BY id")
      .all();
    expect(rows).toEqual([
      { id: "a1", member_id: "m2", catalog_id: null, group_id: null, avoidance_value: "dairy", reason: "allergy", severity: "avoid" },
      { id: "a2", member_id: "m2", catalog_id: null, group_id: null, avoidance_value: "mystery spice", reason: null, severity: "dislike" },
    ]);
  });

  it("carries on from a database that Drizzle's own runner set up", () => {
    drizzleMigrate(drizzle(sqlite), { migrationsFolder: migrationsUpTo("0009_wandering_karen_page") });
    addHousehold();
    update(REAL_MIGRATIONS);
    expect(count("__drizzle_migrations")).toBe(journal.entries.length);
    expect(count("chore_completions")).toBe(2);
  });

  it("keeps every row and link when any table is rebuilt", () => {
    update(REAL_MIGRATIONS);
    addHousehold();
    const before = contents();
    expect(before.chores).toMatchObject([{ created_by_member_id: "m1" }]); // ON DELETE SET NULL
    const all = tables().map(({ name, sql }) => rebuild(name, sql));
    expect(all.length).toBeGreaterThan(20);
    update(migrationsUpTo(journal.entries.at(-1)!.tag, ...all));
    expect(contents()).toEqual(before);
    // Links still work afterwards: deleting a chore deletes its history.
    sqlite.exec("DELETE FROM chores WHERE id = 'c1'");
    expect(count("chore_completions")).toBe(0);
  });

  it("saves a usable copy first, with changes that are still in the write-ahead log", () => {
    update(migrationsUpTo("0009_wandering_karen_page"));
    addHousehold();
    update(REAL_MIGRATIONS);
    expect(copies()).toHaveLength(1);
    const copy = new Database(path.join(root, "backups", copies()[0]));
    copy.pragma("foreign_keys = ON");
    expect(count("chore_completions", copy)).toBe(2);
    expect(count("__drizzle_migrations", copy)).toBe(10);
    // Restoring is running an update on it.
    update(REAL_MIGRATIONS, copy);
    expect(count("chore_completions", copy)).toBe(2);
    copy.close();
  });

  it("undoes everything when a migration fails, and leaves no copies behind however often it is tried", () => {
    const last = journal.entries.at(-1)!.tag;
    update(REAL_MIGRATIONS);
    addHousehold();
    const before = contents();
    const failing = migrationsUpTo(last, "CREATE TABLE extra (id text);", "DELETE FROM chores;--> statement-breakpoint\nSELECT nope;");
    const message = updateError(failing).message;
    updateError(failing);
    expect(message).toContain("updating the database for version 9.9.9 failed (no such column: nope)");
    expect(message).toContain("your data is as it was");
    expect(contents()).toEqual(before);
    expect(copies()).toEqual([]);
    expect(sqlite.pragma("foreign_keys", { simple: true })).toBe(1);
  });

  it("refuses an update that leaves rows pointing at nothing", () => {
    update(REAL_MIGRATIONS);
    addHousehold();
    const message = updateError(migrationsUpTo(journal.entries.at(-1)!.tag, "DELETE FROM chores;")).message;
    expect(message).toContain("broken links from chore_completions to chores");
    expect(count("chores")).toBe(1);
  });

  it("isn't stopped by links that were already broken", () => {
    update(REAL_MIGRATIONS);
    addHousehold();
    sqlite.pragma("foreign_keys = OFF");
    sqlite.exec("DELETE FROM chores");
    update(migrationsUpTo(journal.entries.at(-1)!.tag, "CREATE TABLE extra (id text);"));
    expect(count("extra")).toBe(0);
  });

  it("doesn't touch the database when the copy can't be saved", () => {
    update(REAL_MIGRATIONS);
    addHousehold();
    writeFileSync(path.join(root, "backups"), "a file where the folder should go");
    const message = updateError(migrationsUpTo(journal.entries.at(-1)!.tag, "CREATE TABLE extra (id text);")).message;
    expect(message).toContain("couldn't save a copy");
    expect(tables().map((t) => t.name)).not.toContain("extra");
  });

  it("refuses a database that a newer version has used", () => {
    update(REAL_MIGRATIONS);
    const message = updateError(migrationsUpTo("0016_calm_vance_astro")).message;
    expect(message).toContain("last used by a newer version of Home CMS than this one (9.9.9)");
    expect(copies()).toEqual([]);
  });

  it("never replaces an earlier copy, even when an empty database takes the place of the real one", async () => {
    const old = migrationsUpTo("0009_wandering_karen_page");
    update(old);
    addHousehold();
    update(REAL_MIGRATIONS);
    const [first] = copies();
    sqlite.close();
    for (const suffix of ["", "-wal", "-shm"]) rmSync(path.join(root, `home-cms.db${suffix}`), { force: true });
    sqlite = open();
    update(old);
    await new Promise((resolve) => setTimeout(resolve, 5));
    update(REAL_MIGRATIONS);
    expect(copies()).toHaveLength(2);
    const copy = new Database(path.join(root, "backups", first), { readonly: true });
    expect(count("chores", copy)).toBe(1);
    copy.close();
  });

  it("clears what a killed update left behind, and nothing else", () => {
    const backups = path.join(root, "backups");
    mkdirSync(backups);
    const left = "home-cms-before-update-2026-01-01T00-00-00-000Z.db.partial";
    for (const name of [left, "mine.partial"]) writeFileSync(path.join(backups, name), "");
    update(migrationsUpTo("0009_wandering_karen_page"));
    update(REAL_MIGRATIONS);
    expect(copies()).not.toContain(left);
    expect(copies()).toContain("mine.partial");
    expect(copies().filter((name) => name.endsWith(".db"))).toHaveLength(1);
  });

  it("says so when something else is using the database", () => {
    update(REAL_MIGRATIONS);
    addHousehold();
    const other = open();
    other.exec("BEGIN IMMEDIATE");
    sqlite.pragma("busy_timeout = 20");
    const message = updateError(migrationsUpTo(journal.entries.at(-1)!.tag, "CREATE TABLE extra (id text);")).message;
    other.exec("ROLLBACK");
    other.close();
    expect(message).toContain("something else is using it");
    expect(message).not.toContain("go back to the version");
    expect(copies()).toEqual([]);
  });

  it("keeps the three newest copies of this database and leaves other files alone", () => {
    const backups = path.join(root, "backups");
    mkdirSync(backups);
    // Dated in the future, as they look to a device that started with its clock in the past.
    const older = [1, 2, 3].map((day) => `home-cms-before-update-2999-01-0${day}T00-00-00-000Z.db`);
    for (const name of [...older, "mine.db"]) writeFileSync(path.join(backups, name), "");
    update(migrationsUpTo("0009_wandering_karen_page"));
    addHousehold();
    update(REAL_MIGRATIONS);
    const left = copies();
    expect(left).toHaveLength(4);
    expect(left).toEqual(expect.arrayContaining(["mine.db", older[1], older[2]]));
    const justMade = left.find((name) => name !== "mine.db" && !older.includes(name))!;
    const copy = new Database(path.join(backups, justMade), { readonly: true });
    expect(count("chores", copy)).toBe(1);
    copy.close();
  });
});

describe("runMigrationsOrExit", () => {
  it("logs one message and exits with an error", () => {
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    db.$client.exec("INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('newer', 9999999999999)");
    try {
      runMigrationsOrExit();
    } finally {
      db.$client.exec("DELETE FROM __drizzle_migrations WHERE hash = 'newer'");
    }
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0][0]).toContain("Home CMS can't start: this database was last used by a newer version");
    expect(exit).toHaveBeenCalledWith(1);
  });
});
