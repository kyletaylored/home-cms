import { createHash, randomUUID } from "node:crypto";
import {
  accessSync,
  closeSync,
  constants as fsConstants,
  createReadStream,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, parse as parsePath, relative, resolve, sep } from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import {
  BACKUP_DEFAULT_RETENTION,
  BACKUP_FREQUENCIES,
  BACKUP_MAX_RETENTION,
  BACKUP_MIN_RETENTION,
  type BackupEntry,
  type BackupFrequency,
  type BackupLastRun,
  type BackupOverview,
  type BackupSettings,
  type JobSchedule,
  type ScheduledJobStatus,
  type UpdateBackupSettings,
} from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { familyMembers, scheduledJobs, SETTING_KEYS, users } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { hasRole } from "@/lib/auth/rbac";
import { computeNextRun, formatSchedule, resolveTimeZone } from "@/lib/jobs/schedule";
import { redactErrorMessage } from "@/lib/jobs/redact";
import type { JobTrigger } from "@/lib/jobs/types";
import { emitNotification } from "@/lib/notifications/emit";
import { APP_VERSION } from "@/lib/version";
import { writeTarGzArchive, type TarEntryInput } from "./tar";

export const BACKUP_JOB_ID = "backup";
export const BACKUP_FILE_PREFIX = "home-cms-backup-";
export const BACKUP_FILE_SUFFIX = ".tar.gz";
export const BACKUP_DB_ENTRY_NAME = "home-cms.db";
export const BACKUP_MANIFEST_ENTRY_NAME = "backup-manifest.json";
export const BACKUP_DEFAULT_HOUR = 2;
export const BACKUP_DEFAULT_MINUTE = 0;
export const BACKUP_TEMP_DIR_PREFIX = ".home-cms-backup-tmp-";
export const BACKUP_MAX_DEST_LENGTH = 1024;

const SAFE_BACKUP_FILENAME_RE = /^home-cms-backup-[A-Za-z0-9._-]+\.tar\.gz$/;
const MAX_NOTIFICATION_BODY_LEN = 240;

export interface BackupManifest {
  formatVersion: 1;
  appVersion: string;
  createdAt: string;
  databaseFile: string;
  databaseSizeBytes: number;
  databaseSha256: string;
  uploadsFileCount: number;
  uploadsTotalBytes: number;
  includesSecrets: false;
  note: string;
}

export interface BackupPaths {
  databasePath: string;
  dataDir: string;
  uploadsDir: string;
  defaultBackupDir: string;
}

export function getBackupPaths(databasePathOverride?: string): BackupPaths {
  const databasePath = resolve(databasePathOverride ?? process.env.DATABASE_PATH ?? "./data/home-cms.db");
  const dataDir = dirname(databasePath);
  return {
    databasePath,
    dataDir,
    uploadsDir: join(dataDir, "uploads"),
    defaultBackupDir: join(dataDir, "backups"),
  };
}

export function getEnvBackupDir(): string | null {
  const raw = process.env.BACKUP_DIR?.trim();
  return raw ? raw : null;
}

export function isValidBackupFrequency(value: string | null | undefined): value is BackupFrequency {
  return value !== null && value !== undefined && (BACKUP_FREQUENCIES as readonly string[]).includes(value);
}

export function parseRetentionCount(raw: string | null | undefined): number {
  if (!raw) return BACKUP_DEFAULT_RETENTION;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || String(parsed) !== raw.trim()) return BACKUP_DEFAULT_RETENTION;
  if (parsed < BACKUP_MIN_RETENTION || parsed > BACKUP_MAX_RETENTION) return BACKUP_DEFAULT_RETENTION;
  return parsed;
}

export function isValidRetentionSettingString(raw: string): boolean {
  if (!/^[1-9]\d*$/.test(raw)) return false;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed >= BACKUP_MIN_RETENTION && parsed <= BACKUP_MAX_RETENTION;
}

export function scheduleForBackupFrequency(frequency: BackupFrequency): JobSchedule {
  if (frequency === "hourly") {
    return { kind: "interval", everyMinutes: 60 };
  }
  if (frequency === "weekly") {
    // Sunday at 2:00 AM household time.
    return { kind: "weekly", dayOfWeek: 0, hour: BACKUP_DEFAULT_HOUR, minute: BACKUP_DEFAULT_MINUTE };
  }
  return { kind: "daily", hour: BACKUP_DEFAULT_HOUR, minute: BACKUP_DEFAULT_MINUTE };
}

function isInsideOrEqual(target: string, parent: string): boolean {
  const normTarget = resolve(target);
  const normParent = resolve(parent);
  if (process.platform === "win32") {
    const a = normTarget.toLowerCase();
    const b = normParent.toLowerCase();
    return a === b || a.startsWith(b + sep);
  }
  return normTarget === normParent || normTarget.startsWith(normParent + sep);
}

function resolveWithRealAncestors(targetPath: string): string {
  const abs = resolve(targetPath);
  const missing: string[] = [];
  let current = abs;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) return abs;
    missing.unshift(basename(current));
    current = parent;
  }
  try {
    const realBase = realpathSync(current);
    return missing.length > 0 ? join(realBase, ...missing) : realBase;
  } catch {
    return abs;
  }
}

/**
 * Validates an optional custom backup destination directory.
 * Returns null if valid (including empty/null meaning "use default"), or a
 * plain error message explaining what to fix.
 */
export function validateBackupDestination(
  rawDir: string | null | undefined,
  databasePathOverride?: string,
): string | null {
  if (rawDir === null || rawDir === undefined) return null;
  const trimmed = rawDir.trim();
  if (!trimmed) return null;

  if (trimmed.length > BACKUP_MAX_DEST_LENGTH) {
    return `Backup folder path must be ${BACKUP_MAX_DEST_LENGTH} characters or fewer`;
  }
  if (trimmed.includes("\0")) {
    return "Backup folder path cannot contain null characters";
  }
  if (!isAbsolute(trimmed)) {
    return "Backup folder must be an absolute path";
  }

  const paths = getBackupPaths(databasePathOverride);
  const resolved = resolve(trimmed);
  if (parsePath(resolved).root === resolved) {
    return "Backup folder cannot be the filesystem root";
  }

  const realTarget = resolveWithRealAncestors(resolved);
  const realDbPath = resolveWithRealAncestors(paths.databasePath);
  const realUploadsDir = resolveWithRealAncestors(paths.uploadsDir);

  if (parsePath(realTarget).root === realTarget) {
    return "Backup folder cannot be the filesystem root";
  }
  if (
    process.platform === "win32"
      ? realTarget.toLowerCase() === realDbPath.toLowerCase()
      : realTarget === realDbPath
  ) {
    return "Backup folder cannot be the database file";
  }
  if (isInsideOrEqual(realTarget, realUploadsDir)) {
    return "Backup folder cannot be inside the uploads folder";
  }

  return null;
}

export function isSafeBackupFilename(filename: string): boolean {
  if (!filename || filename.includes("\0")) return false;
  if (filename.includes("/") || filename.includes("\\") || filename.includes("..")) return false;
  if (basename(filename) !== filename) return false;
  return SAFE_BACKUP_FILENAME_RE.test(filename);
}

function findNearestExistingPath(targetPath: string): string | null {
  let current = resolve(targetPath);
  while (true) {
    if (existsSync(current)) return current;
    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

/**
 * True when both paths live on the same filesystem/device (`statSync().dev`).
 * Walks up to the nearest existing parent when the destination folder hasn't
 * been created yet, so Settings can warn before the first backup runs.
 */
export function isSameDisk(pathA: string, pathB: string): boolean {
  const existingA = findNearestExistingPath(pathA);
  const existingB = findNearestExistingPath(pathB);
  if (!existingA || !existingB) return false;
  try {
    const statA = statSync(existingA);
    const statB = statSync(existingB);
    return statA.dev === statB.dev;
  } catch {
    return false;
  }
}

function checkDestinationWritable(destDir: string): { writable: boolean; error: string | null } {
  const resolved = resolve(destDir);
  if (existsSync(resolved)) {
    try {
      const stat = statSync(resolved);
      if (!stat.isDirectory()) {
        return { writable: false, error: "Backup destination exists but is not a folder" };
      }
      accessSync(resolved, fsConstants.W_OK | fsConstants.R_OK);
      return { writable: true, error: null };
    } catch (error) {
      return {
        writable: false,
        error: `Backup folder is not writable (${error instanceof Error ? error.message : String(error)})`,
      };
    }
  }

  const nearest = findNearestExistingPath(resolved);
  if (!nearest) {
    return { writable: false, error: "Backup folder path does not exist on a mounted disk" };
  }
  try {
    const stat = statSync(nearest);
    if (!stat.isDirectory()) {
      return { writable: false, error: "Parent of backup folder is not a directory" };
    }
    accessSync(nearest, fsConstants.W_OK);
    return { writable: true, error: null };
  } catch (error) {
    return {
      writable: false,
      error: `Backup folder cannot be created (${error instanceof Error ? error.message : String(error)})`,
    };
  }
}

export async function getBackupSettings(): Promise<BackupSettings> {
  const [enabledRaw, frequencyRaw, retentionRaw, destinationRaw] = await Promise.all([
    getSetting(SETTING_KEYS.BACKUP_ENABLED),
    getSetting(SETTING_KEYS.BACKUP_FREQUENCY),
    getSetting(SETTING_KEYS.BACKUP_RETENTION_COUNT),
    getSetting(SETTING_KEYS.BACKUP_DESTINATION_DIR),
  ]);

  const enabled = enabledRaw !== "0";
  const frequency: BackupFrequency = isValidBackupFrequency(frequencyRaw) ? frequencyRaw : "daily";
  const retentionCount = parseRetentionCount(retentionRaw);
  const destinationDir = destinationRaw?.trim() ? destinationRaw.trim() : null;
  const envBackupDir = getEnvBackupDir();

  return {
    enabled,
    frequency,
    retentionCount,
    destinationDir,
    envBackupDir,
  };
}

export async function isBackupEnabled(): Promise<boolean> {
  const raw = await getSetting(SETTING_KEYS.BACKUP_ENABLED);
  return raw !== "0";
}

export async function getBackupJobSchedule(): Promise<JobSchedule> {
  const raw = await getSetting(SETTING_KEYS.BACKUP_FREQUENCY);
  const frequency: BackupFrequency = isValidBackupFrequency(raw) ? raw : "daily";
  return scheduleForBackupFrequency(frequency);
}

export function resolveEffectiveBackupDir(settings: Pick<BackupSettings, "destinationDir" | "envBackupDir">, databasePathOverride?: string): string {
  const paths = getBackupPaths(databasePathOverride);
  if (settings.destinationDir?.trim()) return resolve(settings.destinationDir.trim());
  if (settings.envBackupDir?.trim()) return resolve(settings.envBackupDir.trim());
  return paths.defaultBackupDir;
}

export function listBackupFiles(destDir: string): BackupEntry[] {
  const resolved = resolve(destDir);
  if (!existsSync(resolved)) return [];

  let names: string[];
  try {
    names = readdirSync(resolved);
  } catch {
    return [];
  }

  const entries: BackupEntry[] = [];
  for (const name of names) {
    if (!isSafeBackupFilename(name)) continue;
    const fullPath = resolve(resolved, name);
    if (!fullPath.startsWith(resolved + sep)) continue;
    try {
      const stat = lstatSync(fullPath);
      if (!stat.isFile() || stat.isSymbolicLink()) continue;
      entries.push({
        filename: name,
        sizeBytes: stat.size,
        createdAt: parseTimestampFromFilename(name) ?? stat.mtime.toISOString(),
      });
    } catch {
      // Skip unreadable entries.
    }
  }

  // Newest first by filename (UTC ISO timestamp sorts lexicographically).
  return entries.sort((a, b) => b.filename.localeCompare(a.filename));
}

function parseTimestampFromFilename(filename: string): string | null {
  const match = filename.match(
    /^home-cms-backup-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.tar\.gz$/,
  );
  if (!match) return null;
  const iso = `${match[1]}T${match[2]}:${match[3]}:${match[4]}.${match[5]}Z`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function formatBackupTimestamp(date: Date): string {
  return date.toISOString().replace(/[:.]/g, "-");
}

async function computeFileSha256(filePath: string): Promise<string> {
  const hash = createHash("sha256");
  const rs = createReadStream(filePath);
  for await (const chunk of rs) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}

function collectUploadFiles(uploadsDir: string): Array<{ archivePath: string; sourcePath: string; size: number; mtime: Date }> {
  if (!existsSync(uploadsDir)) return [];
  const root = resolve(uploadsDir);
  const results: Array<{ archivePath: string; sourcePath: string; size: number; mtime: Date }> = [];

  const walk = (dir: string) => {
    let entries: string[];
    try {
      entries = readdirSync(dir).sort();
    } catch {
      return;
    }

    for (const name of entries) {
      // Never pick up environment files or hidden secret files even if placed inside uploads/.
      if (name === ".env" || name.startsWith(".env.")) continue;
      const fullPath = resolve(dir, name);
      if (!fullPath.startsWith(root + sep)) continue;

      let stat;
      try {
        stat = lstatSync(fullPath);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        walk(fullPath);
      } else if (stat.isFile()) {
        const rel = relative(root, fullPath).replace(/\\/g, "/");
        results.push({
          archivePath: `uploads/${rel}`,
          sourcePath: fullPath,
          size: stat.size,
          mtime: stat.mtime,
        });
      }
    }
  };

  walk(root);
  return results;
}

function verifySqliteSnapshot(snapshotPath: string): void {
  const check = new Database(snapshotPath, { readonly: true });
  try {
    const result = check.pragma("integrity_check", { simple: true });
    if (result !== "ok") {
      throw new Error(`SQLite integrity check failed: ${String(result)}`);
    }
  } finally {
    check.close();
  }
}

function flushDirIfSupported(dirPath: string): void {
  if (process.platform === "win32") return;
  const fd = openSync(dirPath, "r");
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

function discardPath(target: string): void {
  try {
    rmSync(target, { recursive: true, force: true });
  } catch (error) {
    console.warn(`Couldn't clean up ${target}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Deletes old `home-cms-backup-*.tar.gz` files beyond `keepCount`, always
 * preserving `justCreatedFilename` and never touching pre-migration `.db` copies.
 */
export function pruneOldBackups(destDir: string, keepCount: number, justCreatedFilename?: string): string[] {
  const safeKeep = Math.max(BACKUP_MIN_RETENTION, Math.min(BACKUP_MAX_RETENTION, Math.floor(keepCount)));
  const resolved = resolve(destDir);
  const all = listBackupFiles(resolved);
  const toKeep = new Set<string>();
  if (justCreatedFilename) toKeep.add(justCreatedFilename);

  for (const entry of all) {
    if (toKeep.size >= safeKeep) break;
    toKeep.add(entry.filename);
  }

  const deleted: string[] = [];
  for (const entry of all) {
    if (toKeep.has(entry.filename)) continue;
    const fullPath = resolve(resolved, entry.filename);
    if (!fullPath.startsWith(resolved + sep)) continue;
    try {
      rmSync(fullPath, { force: true });
      deleted.push(entry.filename);
    } catch (error) {
      console.warn(`Couldn't prune old backup ${entry.filename}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return deleted;
}

export interface CreateBackupOptions {
  databasePath?: string;
  destinationDir?: string;
  retentionCount?: number;
  now?: Date;
  /** Optional hook for tests to simulate snapshot verification failures. */
  verifySnapshot?: (snapshotPath: string) => void;
  /** Optional hook for tests to simulate post-snapshot write failures. */
  afterSnapshot?: () => void;
}

export interface CreateBackupResult {
  filename: string;
  archivePath: string;
  sizeBytes: number;
  manifest: BackupManifest;
  prunedFiles: string[];
  summary: string;
}

/**
 * Creates a verified, atomic `.tar.gz` backup containing:
 * - `home-cms.db` (created online with SQLite `VACUUM INTO`, checked with `PRAGMA integrity_check`)
 * - `uploads/...` (all regular files next to the database; symlinks & `.env*` skipped)
 * - `backup-manifest.json` (metadata and SHA-256 checksum; never secrets or `ENCRYPTION_KEY`)
 *
 * Old backups are pruned ONLY after the new archive passes integrity verification
 * and is atomically moved into its final filename.
 */
export async function createVerifiedBackup(options: CreateBackupOptions = {}): Promise<CreateBackupResult> {
  const paths = getBackupPaths(options.databasePath);
  const now = options.now ?? new Date();
  const destDir = resolve(options.destinationDir ?? paths.defaultBackupDir);
  const retentionCount = options.retentionCount ?? BACKUP_DEFAULT_RETENTION;

  const pathValidationError = validateBackupDestination(destDir, paths.databasePath);
  if (pathValidationError) {
    throw new Error(pathValidationError);
  }

  mkdirSync(destDir, { recursive: true });

  // Clean up leftover partial archives and orphaned temp work directories from interrupted runs.
  for (const name of readdirSync(destDir)) {
    if (
      (name.startsWith(BACKUP_FILE_PREFIX) && name.endsWith(".partial")) ||
      name.startsWith(BACKUP_TEMP_DIR_PREFIX)
    ) {
      discardPath(join(destDir, name));
    }
  }

  const timestamp = formatBackupTimestamp(now);
  const filename = `${BACKUP_FILE_PREFIX}${timestamp}${BACKUP_FILE_SUFFIX}`;
  const finalPath = resolve(destDir, filename);
  const partialPath = `${finalPath}.partial`;
  const tempWorkDir = join(destDir, `${BACKUP_TEMP_DIR_PREFIX}${randomUUID()}`);
  const snapshotPath = join(tempWorkDir, BACKUP_DB_ENTRY_NAME);

  mkdirSync(tempWorkDir, { recursive: true });

  try {
    // 1. Online consistent snapshot including committed WAL state — no downtime.
    const source = new Database(paths.databasePath, { readonly: true });
    try {
      source.prepare("VACUUM INTO ?").run(snapshotPath);
    } finally {
      source.close();
    }

    // 2. Verify snapshot integrity BEFORE archiving or pruning older backups.
    const verifyFn = options.verifySnapshot ?? verifySqliteSnapshot;
    verifyFn(snapshotPath);

    // Ensure the snapshot bytes are flushed before computing checksum and archiving.
    const snapFd = openSync(snapshotPath, "r+");
    try {
      fsyncSync(snapFd);
    } finally {
      closeSync(snapFd);
    }

    options.afterSnapshot?.();

    const dbStat = statSync(snapshotPath);
    const databaseSha256 = await computeFileSha256(snapshotPath);

    // 3. Collect uploads (excluding symlinks and .env* files).
    const uploadFiles = collectUploadFiles(paths.uploadsDir);
    const uploadsTotalBytes = uploadFiles.reduce((sum, item) => sum + item.size, 0);

    const manifest: BackupManifest = {
      formatVersion: 1,
      appVersion: APP_VERSION,
      createdAt: now.toISOString(),
      databaseFile: BACKUP_DB_ENTRY_NAME,
      databaseSizeBytes: dbStat.size,
      databaseSha256,
      uploadsFileCount: uploadFiles.length,
      uploadsTotalBytes,
      includesSecrets: false,
      note: "ENCRYPTION_KEY and .env are intentionally excluded. Keep ENCRYPTION_KEY separately to decrypt saved API keys after restoring onto a new machine.",
    };

    const tarEntries: TarEntryInput[] = [
      {
        name: BACKUP_MANIFEST_ENTRY_NAME,
        kind: "buffer",
        data: Buffer.from(JSON.stringify(manifest, null, 2), "utf8"),
        mtime: now,
      },
      {
        name: BACKUP_DB_ENTRY_NAME,
        kind: "file",
        sourcePath: snapshotPath,
        size: dbStat.size,
        mtime: now,
      },
      ...uploadFiles.map(
        (file): TarEntryInput => ({
          name: file.archivePath,
          kind: "file",
          sourcePath: file.sourcePath,
          size: file.size,
          mtime: file.mtime,
        }),
      ),
    ];

    // 4. Write compressed tar.gz atomically to a `.partial` file, fsync, then rename.
    await writeTarGzArchive(partialPath, tarEntries);
    renameSync(partialPath, finalPath);
    flushDirIfSupported(destDir);

    const archiveStat = statSync(finalPath);

    // 5. Prune older backups ONLY after the new backup succeeded and verified.
    const prunedFiles = pruneOldBackups(destDir, retentionCount, filename);

    const sizeLabel = formatBytes(archiveStat.size);
    const summary =
      `Saved ${filename} (${sizeLabel}, ${uploadFiles.length} upload file(s), integrity check ok)` +
      (prunedFiles.length > 0 ? `; pruned ${prunedFiles.length} old backup(s)` : "");

    return {
      filename,
      archivePath: finalPath,
      sizeBytes: archiveStat.size,
      manifest,
      prunedFiles,
      summary,
    };
  } catch (error) {
    discardPath(partialPath);
    throw error;
  } finally {
    discardPath(tempWorkDir);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export async function notifyAdminsBackupFailed(message: string, trigger: JobTrigger = "schedule"): Promise<number> {
  const truncated =
    message.length > MAX_NOTIFICATION_BODY_LEN
      ? `${message.slice(0, MAX_NOTIFICATION_BODY_LEN - 3)}...`
      : message;

  const title = trigger === "manual" ? "Backup failed" : "Automatic backup failed";
  const adminMembers = await db
    .select({ id: familyMembers.id, role: users.role })
    .from(familyMembers)
    .innerJoin(users, eq(familyMembers.userId, users.id));

  let notified = 0;
  for (const member of adminMembers) {
    if (!hasRole({ role: member.role }, "admin")) continue;
    await emitNotification({
      memberId: member.id,
      type: "backup_failed",
      title,
      body: truncated,
      linkHref: "/settings#backups",
      sourceType: "backup",
    });
    notified++;
  }
  return notified;
}

/**
 * Job runner entrypoint for `id: "backup"`.
 * Notifies all admin family members if the backup fails, then rethrows so the
 * scheduled job runner records `lastStatus: "failed"` and `lastError`.
 */
export async function runBackupJob(ctx: { now: Date; trigger: JobTrigger }): Promise<{ summary: string }> {
  const settings = await getBackupSettings();
  const rawConfiguredDest = settings.destinationDir ?? settings.envBackupDir;

  try {
    // Validate the raw configured path BEFORE resolving it against cwd, so a
    // relative path in settings or BACKUP_DIR is rejected instead of silently
    // writing somewhere unexpected.
    const validationError = validateBackupDestination(rawConfiguredDest);
    if (validationError) {
      throw new Error(validationError);
    }

    const destDir = resolveEffectiveBackupDir(settings);
    const result = await createVerifiedBackup({
      destinationDir: destDir,
      retentionCount: settings.retentionCount,
      now: ctx.now,
    });
    return { summary: result.summary };
  } catch (error) {
    const reason = redactErrorMessage(error);
    await notifyAdminsBackupFailed(reason, ctx.trigger).catch((notifyError) => {
      console.error("Failed to notify admins about backup failure:", redactErrorMessage(notifyError));
    });
    throw error;
  }
}

export async function updateBackupSettings(input: UpdateBackupSettings): Promise<{ ok: true } | { ok: false; error: string }> {
  if (input.destinationDir !== undefined) {
    const validationError = validateBackupDestination(input.destinationDir);
    if (validationError) {
      return { ok: false, error: validationError };
    }
  }

  if (input.enabled !== undefined) {
    await setSetting(SETTING_KEYS.BACKUP_ENABLED, input.enabled ? "1" : "0");
  }
  if (input.frequency !== undefined) {
    await setSetting(SETTING_KEYS.BACKUP_FREQUENCY, input.frequency);
  }
  if (input.retentionCount !== undefined) {
    await setSetting(SETTING_KEYS.BACKUP_RETENTION_COUNT, String(input.retentionCount));
  }
  if (input.destinationDir !== undefined) {
    await setSetting(SETTING_KEYS.BACKUP_DESTINATION_DIR, input.destinationDir ? input.destinationDir.trim() : "");
  }

  return { ok: true };
}

function parseJobStatus(value: string | null | undefined): ScheduledJobStatus | null {
  if (value === "running" || value === "success" || value === "skipped" || value === "failed") {
    return value;
  }
  return null;
}

export async function getBackupOverview(now: Date = new Date()): Promise<BackupOverview> {
  const paths = getBackupPaths();
  const settings = await getBackupSettings();
  const rawConfiguredDest = settings.destinationDir ?? settings.envBackupDir;
  const rawValidationError = validateBackupDestination(rawConfiguredDest, paths.databasePath);
  const effectiveDestinationDir = resolveEffectiveBackupDir(settings, paths.databasePath);
  const sameDisk = isSameDisk(paths.dataDir, effectiveDestinationDir);
  const sameDiskWarning = sameDisk
    ? "Backups are stored on the same disk as your data folder. A disk failure could lose both; mount a second disk and set a custom folder or BACKUP_DIR."
    : null;

  const destinationCheck = rawValidationError
    ? { writable: false, error: rawValidationError }
    : checkDestinationWritable(effectiveDestinationDir);
  const backups = rawValidationError ? [] : listBackupFiles(effectiveDestinationDir);

  const timeZone = resolveTimeZone(await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE));
  const schedule = scheduleForBackupFrequency(settings.frequency);
  const jobRow = await db.query.scheduledJobs.findFirst({ where: eq(scheduledJobs.id, BACKUP_JOB_ID) });

  const lastStatus = parseJobStatus(jobRow?.lastStatus);
  const lastStarted = jobRow?.lastStartedAt ? new Date(jobRow.lastStartedAt) : null;
  const validLastStarted = lastStarted && !Number.isNaN(lastStarted.getTime()) ? lastStarted : null;

  let nextRunAt: string | null = null;
  if (settings.enabled) {
    const anchor = validLastStarted ?? now;
    const candidate = computeNextRun(schedule, anchor, timeZone);
    nextRunAt = (
      lastStatus === "running" || candidate.getTime() <= now.getTime()
        ? computeNextRun(schedule, now, timeZone)
        : candidate
    ).toISOString();
  }

  let integrityStatus: "ok" | "failed" | null = null;
  if (lastStatus === "success") {
    integrityStatus = "ok";
  } else if (lastStatus === "failed" && jobRow?.lastError?.toLowerCase().includes("integrity")) {
    integrityStatus = "failed";
  }

  const lastRun: BackupLastRun = {
    status: lastStatus,
    startedAt: jobRow?.lastStartedAt ?? null,
    finishedAt: jobRow?.lastFinishedAt ?? null,
    durationMs: jobRow?.lastDurationMs ?? null,
    summary: jobRow?.lastSummary ?? null,
    error: jobRow?.lastError ?? null,
    integrityStatus,
    latestSizeBytes: backups[0]?.sizeBytes ?? null,
  };

  return {
    settings,
    effectiveDestinationDir,
    defaultDestinationDir: paths.defaultBackupDir,
    sameDisk,
    sameDiskWarning,
    destinationWritable: destinationCheck.writable,
    destinationError: destinationCheck.error,
    scheduleLabel: settings.enabled ? formatSchedule(schedule) : "Disabled",
    timeZone,
    nextRunAt,
    lastRun,
    backups,
  };
}

export interface DownloadableBackup {
  filename: string;
  fullPath: string;
  sizeBytes: number;
}

/**
 * Resolves a requested backup filename strictly inside the configured backup
 * destination directory, rejecting traversal attempts and symlinks.
 */
export async function resolveBackupArchiveForDownload(
  filename: string,
): Promise<DownloadableBackup | null> {
  if (!isSafeBackupFilename(filename)) return null;

  const settings = await getBackupSettings();
  const destDir = resolveEffectiveBackupDir(settings);
  const fullPath = resolve(destDir, filename);

  if (!fullPath.startsWith(destDir + sep)) return null;
  if (!existsSync(fullPath)) return null;

  let stat;
  try {
    stat = lstatSync(fullPath);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.isSymbolicLink()) return null;

  return {
    filename,
    fullPath,
    sizeBytes: stat.size,
  };
}
