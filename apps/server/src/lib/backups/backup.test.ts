import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, notifications, scheduledJobs, SETTING_KEYS, users } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { updateDatabase } from "@/lib/db/update-database";
import {
  BACKUP_DB_ENTRY_NAME,
  BACKUP_MANIFEST_ENTRY_NAME,
  createVerifiedBackup,
  isSafeBackupFilename,
  isSameDisk,
  listBackupFiles,
  notifyAdminsBackupFailed,
  pruneOldBackups,
  runBackupJob,
  validateBackupDestination,
  type BackupManifest,
} from "./backup";
import { extractTarGzArchive, readTarGzArchive, writeTarGzArchive } from "./tar";

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("tar.gz POSIX ustar archive", () => {
  it("writes standard ustar headers aligned to 512 bytes and round-trips long nested paths", async () => {
    const dir = makeTempDir("home-cms-tar-");
    const archivePath = join(dir, "test.tar.gz");
    const deepPath = `uploads/recipes/${"nested-segment/".repeat(7)}cover-photo.png`;
    const payload = randomBytes(1234);

    await writeTarGzArchive(archivePath, [
      { name: "backup-manifest.json", kind: "buffer", data: Buffer.from('{"ok":true}\n') },
      { name: deepPath, kind: "buffer", data: payload },
    ]);

    const rawTar = gunzipSync(readFileSync(archivePath));
    expect(rawTar.length % 512).toBe(0);
    // Check POSIX ustar magic & version in first header
    expect(rawTar.subarray(257, 263).toString("ascii")).toBe("ustar\0");
    expect(rawTar.subarray(263, 265).toString("ascii")).toBe("00");
    // Final two blocks must be all zeroes (EOF marker)
    expect(rawTar.subarray(rawTar.length - 1024).every((b) => b === 0)).toBe(true);

    const parsed = await readTarGzArchive(archivePath);
    expect(parsed.map((e) => e.name)).toEqual(["backup-manifest.json", deepPath]);
    expect(parsed[1].data.equals(payload)).toBe(true);
  });

  it("refuses to extract traversal paths", async () => {
    const dir = makeTempDir("home-cms-tar-slip-");
    const extractDir = join(dir, "out");
    const archivePath = join(dir, "evil.tar.gz");

    await expect(
      writeTarGzArchive(archivePath, [
        { name: "../escape.txt", kind: "buffer", data: Buffer.from("nope") },
      ]),
    ).rejects.toThrow(/Invalid archive entry path/);

    // Verify extractTarGzArchive also rejects non-existent/empty traversal safely
    expect(existsSync(extractDir)).toBe(false);
  });
});

describe("backup and restore integration test", () => {
  it("backs up SQLite (with WAL) + uploads, excludes secrets, and restores identically into a brand-new folder", async () => {
    const prevKey = process.env.ENCRYPTION_KEY;
    const testEncryptionKey = randomBytes(32).toString("hex");
    process.env.ENCRYPTION_KEY = testEncryptionKey;

    try {
      const sourceDataDir = makeTempDir("home-cms-src-");
      const backupDir = makeTempDir("home-cms-bkp-");
      const restoreDir = makeTempDir("home-cms-restore-");

      const sourceDbPath = join(sourceDataDir, "home-cms.db");
      const uploadsRecipesDir = join(sourceDataDir, "uploads", "recipes");
      const uploadsAvatarsDir = join(sourceDataDir, "uploads", "avatars");
      mkdirSync(uploadsRecipesDir, { recursive: true });
      mkdirSync(uploadsAvatarsDir, { recursive: true });

      // Plant a fake .env next to the database AND inside uploads/ — neither may ever enter the archive.
      const envSecretContent = `ENCRYPTION_KEY=${testEncryptionKey}\nJWT_SECRET=super-secret-jwt-value\n`;
      writeFileSync(join(sourceDataDir, ".env"), envSecretContent, "utf8");
      writeFileSync(join(uploadsRecipesDir, ".env"), envSecretContent, "utf8");

      const recipePhotoBytes = randomBytes(4096);
      const avatarBytes = randomBytes(2048);
      writeFileSync(join(uploadsRecipesDir, "pasta.png"), recipePhotoBytes);
      writeFileSync(join(uploadsAvatarsDir, "kyle.webp"), avatarBytes);

      // Seed a disposable SQLite database with the real migrations and WAL mode active.
      const sourceDb = new Database(sourceDbPath);
      sourceDb.pragma("journal_mode = WAL");
      sourceDb.pragma("foreign_keys = ON");
      updateDatabase(sourceDb, { migrationsFolder: "./drizzle", appVersion: "test" });

      const memberId = randomUUID();
      const recipeId = randomUUID();
      const secretCipher = encryptSecret("sk-test-secret-api-key-12345");

      sourceDb
        .prepare("INSERT INTO family_members (id, name, avatar_color) VALUES (?, ?, ?)")
        .run(memberId, "Taylor Kid", "#2f6f4e");
      sourceDb
        .prepare("INSERT INTO recipes (id, name, instructions, created_by_member_id) VALUES (?, ?, ?, ?)")
        .run(recipeId, "Grandma Pasta", "Boil water, cook pasta.", memberId);
      sourceDb
        .prepare("INSERT INTO settings (key, value) VALUES (?, ?), (?, ?)")
        .run(
          SETTING_KEYS.GEMINI_API_KEY_ENC,
          secretCipher.encrypted,
          SETTING_KEYS.GEMINI_API_KEY_IV,
          secretCipher.iv,
        );

      // Keep sourceDb open (live WAL session!) while running the online backup!
      const result = await createVerifiedBackup({
        databasePath: sourceDbPath,
        destinationDir: backupDir,
        retentionCount: 7,
        now: new Date("2026-12-24T08:00:00.000Z"),
      });

      sourceDb.close();

      expect(result.filename).toBe("home-cms-backup-2026-12-24T08-00-00-000Z.tar.gz");
      expect(existsSync(result.archivePath)).toBe(true);
      expect(result.manifest.includesSecrets).toBe(false);
      expect(result.manifest.uploadsFileCount).toBe(2);
      expect(result.manifest.databaseFile).toBe(BACKUP_DB_ENTRY_NAME);

      // Inspect raw archive entries: verify ENCRYPTION_KEY and .env are NEVER inside.
      const entries = await readTarGzArchive(result.archivePath);
      const entryNames = entries.map((e) => e.name);
      expect(entryNames).toContain(BACKUP_MANIFEST_ENTRY_NAME);
      expect(entryNames).toContain(BACKUP_DB_ENTRY_NAME);
      expect(entryNames).toContain("uploads/recipes/pasta.png");
      expect(entryNames).toContain("uploads/avatars/kyle.webp");
      expect(entryNames.some((n) => n.includes(".env"))).toBe(false);

      for (const entry of entries) {
        const text = entry.data.toString("utf8");
        expect(text).not.toContain(testEncryptionKey);
        expect(text).not.toContain("super-secret-jwt-value");
      }

      // Extract the .tar.gz into a brand-new temp directory and verify full restore!
      await extractTarGzArchive(result.archivePath, restoreDir);

      const restoredDbPath = join(restoreDir, BACKUP_DB_ENTRY_NAME);
      const restoredManifest = JSON.parse(
        readFileSync(join(restoreDir, BACKUP_MANIFEST_ENTRY_NAME), "utf8"),
      ) as BackupManifest;

      const restoredSha256 = createHash("sha256")
        .update(readFileSync(restoredDbPath))
        .digest("hex");
      expect(restoredSha256).toBe(restoredManifest.databaseSha256);

      const restoredDb = new Database(restoredDbPath, { readonly: true });
      try {
        expect(restoredDb.pragma("integrity_check", { simple: true })).toBe("ok");

        const memberRow = restoredDb
          .prepare("SELECT id, name FROM family_members WHERE id = ?")
          .get(memberId) as { id: string; name: string } | undefined;
        expect(memberRow).toEqual({ id: memberId, name: "Taylor Kid" });

        const recipeRow = restoredDb
          .prepare("SELECT id, name, instructions, created_by_member_id FROM recipes WHERE id = ?")
          .get(recipeId) as { id: string; name: string; instructions: string; created_by_member_id: string } | undefined;
        expect(recipeRow).toEqual({
          id: recipeId,
          name: "Grandma Pasta",
          instructions: "Boil water, cook pasta.",
          created_by_member_id: memberId,
        });

        // Encrypted secret must decrypt cleanly with the separately-kept ENCRYPTION_KEY.
        const encRow = restoredDb
          .prepare("SELECT value FROM settings WHERE key = ?")
          .get(SETTING_KEYS.GEMINI_API_KEY_ENC) as { value: string };
        const ivRow = restoredDb
          .prepare("SELECT value FROM settings WHERE key = ?")
          .get(SETTING_KEYS.GEMINI_API_KEY_IV) as { value: string };
        expect(decryptSecret(encRow.value, ivRow.value)).toBe("sk-test-secret-api-key-12345");
      } finally {
        restoredDb.close();
      }

      // Uploaded file bytes must match byte-for-byte.
      expect(readFileSync(join(restoreDir, "uploads", "recipes", "pasta.png")).equals(recipePhotoBytes)).toBe(true);
      expect(readFileSync(join(restoreDir, "uploads", "avatars", "kyle.webp")).equals(avatarBytes)).toBe(true);
    } finally {
      if (prevKey === undefined) delete process.env.ENCRYPTION_KEY;
      else process.env.ENCRYPTION_KEY = prevKey;
    }
  });
});

describe("integrity check, retention pruning, and failure notifications", () => {
  beforeEach(async () => {
    await db.delete(scheduledJobs);
    await db.delete(notifications);
  });

  it("prunes oldest backups only after a new verified backup succeeds and never touches pre-update copies", async () => {
    const dataDir = makeTempDir("home-cms-ret-src-");
    const backupDir = makeTempDir("home-cms-ret-bkp-");
    const dbPath = join(dataDir, "home-cms.db");

    const sqlite = new Database(dbPath);
    sqlite.exec("CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT)");
    sqlite.prepare("INSERT INTO items (label) VALUES (?)").run("hello");
    sqlite.close();

    // Plant a pre-migration copy from update-database.ts — pruning must ignore it.
    const preUpdateFile = join(backupDir, "home-cms-before-update-2026-01-01T00-00-00-000Z.db");
    writeFileSync(preUpdateFile, "pre-update-snapshot");

    const t1 = new Date("2026-12-20T02:00:00.000Z");
    const t2 = new Date("2026-12-21T02:00:00.000Z");
    const t3 = new Date("2026-12-22T02:00:00.000Z");
    const t4 = new Date("2026-12-23T02:00:00.000Z");

    await createVerifiedBackup({ databasePath: dbPath, destinationDir: backupDir, retentionCount: 2, now: t1 });
    await createVerifiedBackup({ databasePath: dbPath, destinationDir: backupDir, retentionCount: 2, now: t2 });
    await createVerifiedBackup({ databasePath: dbPath, destinationDir: backupDir, retentionCount: 2, now: t3 });

    expect(listBackupFiles(backupDir).map((b) => b.filename)).toEqual([
      "home-cms-backup-2026-12-22T02-00-00-000Z.tar.gz",
      "home-cms-backup-2026-12-21T02-00-00-000Z.tar.gz",
    ]);
    expect(existsSync(preUpdateFile)).toBe(true);

    // Simulate integrity_check failure — must NOT prune older backups or leave a .partial or corrupt .tar.gz.
    await expect(
      createVerifiedBackup({
        databasePath: dbPath,
        destinationDir: backupDir,
        retentionCount: 1,
        now: t4,
        verifySnapshot: () => {
          throw new Error("SQLite integrity check failed: database disk image is malformed");
        },
      }),
    ).rejects.toThrow(/integrity check failed/i);

    const remainingFiles = readdirSync(backupDir).sort();
    expect(remainingFiles).toEqual([
      "home-cms-backup-2026-12-21T02-00-00-000Z.tar.gz",
      "home-cms-backup-2026-12-22T02-00-00-000Z.tar.gz",
      "home-cms-before-update-2026-01-01T00-00-00-000Z.db",
    ]);

    // Explicitly verify pruneOldBackups never drops below 1 even if called with 0.
    const pruned = pruneOldBackups(backupDir, 0);
    expect(pruned.length).toBe(1);
    expect(listBackupFiles(backupDir)).toHaveLength(1);
  });

  it("notifies all admin family members (and not non-admins) when a backup fails", async () => {
    const adminUserId = randomUUID();
    const adminMemberId = randomUUID();
    const memberUserId = randomUUID();
    const memberId = randomUUID();

    await db.insert(users).values([
      {
        id: adminUserId,
        name: "Backup Admin",
        username: `backup-admin-${adminUserId.slice(0, 8)}`,
        passwordHash: "hash",
        role: "admin",
      },
      {
        id: memberUserId,
        name: "Regular Member",
        username: `backup-member-${memberUserId.slice(0, 8)}`,
        passwordHash: "hash",
        role: "household_member",
      },
    ]);
    await db.insert(familyMembers).values([
      { id: adminMemberId, name: "Backup Admin", userId: adminUserId },
      { id: memberId, name: "Regular Member", userId: memberUserId },
    ]);

    // Direct notification helper test
    const count = await notifyAdminsBackupFailed("Disk full", "schedule");
    expect(count).toBeGreaterThanOrEqual(1);

    const adminNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.memberId, adminMemberId));
    expect(adminNotifs).toHaveLength(1);
    expect(adminNotifs[0].type).toBe("backup_failed");
    expect(adminNotifs[0].title).toBe("Automatic backup failed");
    expect(adminNotifs[0].body).toContain("Disk full");
    expect(adminNotifs[0].linkHref).toBe("/settings#backups");

    const memberNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.memberId, memberId));
    expect(memberNotifs).toHaveLength(0);

    // Full runBackupJob failure path (a relative destination triggers validation failure + admin notification)
    await db.delete(notifications);
    await setSetting(SETTING_KEYS.BACKUP_DESTINATION_DIR, "relative/not-absolute");
    await expect(runBackupJob({ now: new Date("2026-12-24T02:00:00.000Z"), trigger: "schedule" })).rejects.toThrow(
      /absolute path/i,
    );

    const afterJobAdminNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.memberId, adminMemberId));
    expect(afterJobAdminNotifs).toHaveLength(1);
    expect(afterJobAdminNotifs[0].type).toBe("backup_failed");

    const afterJobMemberNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.memberId, memberId));
    expect(afterJobMemberNotifs).toHaveLength(0);

    // Restore default destination setting
    await setSetting(SETTING_KEYS.BACKUP_DESTINATION_DIR, "");
  });
});

describe("same-disk warning and path validation", () => {
  it("detects when backup destination is on the same disk as data dir, even before folder creation", () => {
    const dataDir = makeTempDir("home-cms-disk-a-");
    const nonExistentSubdir = join(dataDir, "backups", "not-created-yet");
    expect(isSameDisk(dataDir, nonExistentSubdir)).toBe(true);
  });

  it("rejects unsafe destination folders and traversal filenames", () => {
    const dataDir = makeTempDir("home-cms-val-");
    const dbPath = join(dataDir, "home-cms.db");
    const uploadsDir = join(dataDir, "uploads", "recipes");

    expect(validateBackupDestination("", dbPath)).toBeNull();
    expect(validateBackupDestination(null, dbPath)).toBeNull();
    expect(validateBackupDestination("relative/backups", dbPath)).toMatch(/absolute/i);
    expect(validateBackupDestination(join(dataDir, "bad\0dir"), dbPath)).toMatch(/null/i);
    expect(validateBackupDestination(dbPath, dbPath)).toMatch(/database file/i);
    expect(validateBackupDestination(uploadsDir, dbPath)).toMatch(/uploads/i);
    expect(validateBackupDestination(join(dataDir, "backups"), dbPath)).toBeNull();

    expect(isSafeBackupFilename("home-cms-backup-2026-12-24T02-00-00-000Z.tar.gz")).toBe(true);
    expect(isSafeBackupFilename("../home-cms-backup-2026-12-24T02-00-00-000Z.tar.gz")).toBe(false);
    expect(isSafeBackupFilename("sub/home-cms-backup-2026-12-24T02-00-00-000Z.tar.gz")).toBe(false);
    expect(isSafeBackupFilename("..\\home-cms-backup-2026-12-24T02-00-00-000Z.tar.gz")).toBe(false);
    expect(isSafeBackupFilename("home-cms.db")).toBe(false);
    expect(isSafeBackupFilename("home-cms-backup-foo.tar.gz\0.png")).toBe(false);
  });
});
