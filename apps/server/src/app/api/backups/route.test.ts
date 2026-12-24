import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { scheduledJobs, SETTING_KEYS, users } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { signAccessToken } from "@/lib/auth/jwt";
import { resetJobRunnerStateForTests } from "@/lib/jobs/runner";
import { readTarGzArchive } from "@/lib/backups/tar";
import * as backupsRoute from "./route";
import * as runBackupRoute from "./run/route";
import * as downloadBackupRoute from "./[filename]/download/route";
import * as jobsRoute from "../jobs/route";
import * as settingsRoute from "../settings/route";

type Role = "admin" | "family_manager" | "household_member";

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function tokenFor(role: Role) {
  const id = randomUUID();
  const suffix = id.slice(0, 8);
  await db.insert(users).values({
    id,
    name: `Backups API ${role} ${suffix}`,
    username: `backups-api-${role}-${suffix}`,
    passwordHash: "not-a-real-hash",
    role,
  });
  return signAccessToken(id);
}

function makeRequest(
  path: string,
  method: "GET" | "POST" | "PATCH",
  token?: string,
  body?: unknown,
) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

beforeEach(async () => {
  resetJobRunnerStateForTests();
  await db.delete(scheduledJobs);
  await setSetting(SETTING_KEYS.BACKUP_ENABLED, "1");
  await setSetting(SETTING_KEYS.BACKUP_FREQUENCY, "daily");
  await setSetting(SETTING_KEYS.BACKUP_RETENTION_COUNT, "7");
  await setSetting(SETTING_KEYS.BACKUP_DESTINATION_DIR, "");
});

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("RBAC: all backup endpoints require admin", () => {
  const sampleFile = "home-cms-backup-2026-12-24T02-00-00-000Z.tar.gz";

  it("returns 401 without a token on all backup endpoints", async () => {
    expect((await backupsRoute.GET(makeRequest("/api/backups", "GET"))).status).toBe(401);
    expect((await backupsRoute.PATCH(makeRequest("/api/backups", "PATCH", undefined, {}))).status).toBe(401);
    expect((await runBackupRoute.POST(makeRequest("/api/backups/run", "POST"))).status).toBe(401);
    expect(
      (
        await downloadBackupRoute.GET(makeRequest(`/api/backups/${sampleFile}/download`, "GET"), {
          params: Promise.resolve({ filename: sampleFile }),
        })
      ).status,
    ).toBe(401);
  });

  it("returns 403 for non-admin roles on all backup endpoints", async () => {
    for (const role of ["household_member", "family_manager"] as const) {
      const token = await tokenFor(role);
      expect((await backupsRoute.GET(makeRequest("/api/backups", "GET", token))).status).toBe(403);
      expect((await backupsRoute.PATCH(makeRequest("/api/backups", "PATCH", token, {}))).status).toBe(403);
      expect((await runBackupRoute.POST(makeRequest("/api/backups/run", "POST", token))).status).toBe(403);
      expect(
        (
          await downloadBackupRoute.GET(makeRequest(`/api/backups/${sampleFile}/download`, "GET", token), {
            params: Promise.resolve({ filename: sampleFile }),
          })
        ).status,
      ).toBe(403);
    }
  });
});

describe("GET/PATCH /api/backups and integration with /api/jobs", () => {
  it("validates settings and reflects updated backup frequency in /api/jobs", async () => {
    const token = await tokenFor("admin");

    expect(
      (await backupsRoute.PATCH(makeRequest("/api/backups", "PATCH", token, { retentionCount: 0 }))).status,
    ).toBe(400);
    expect(
      (await backupsRoute.PATCH(makeRequest("/api/backups", "PATCH", token, { retentionCount: 91 }))).status,
    ).toBe(400);
    expect(
      (await backupsRoute.PATCH(makeRequest("/api/backups", "PATCH", token, { frequency: "yearly" }))).status,
    ).toBe(400);
    expect(
      (
        await backupsRoute.PATCH(
          makeRequest("/api/backups", "PATCH", token, { destinationDir: "relative/path" }),
        )
      ).status,
    ).toBe(400);

    // Generic PATCH /api/settings must also validate backup_* keys.
    expect(
      (
        await settingsRoute.PATCH(
          makeRequest("/api/settings", "PATCH", token, { backup_retention_count: "999" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await settingsRoute.PATCH(
          makeRequest("/api/settings", "PATCH", token, { backup_frequency: "never" }),
        )
      ).status,
    ).toBe(400);

    const backupDir = makeTempDir("home-cms-api-bkp-");
    const patchRes = await backupsRoute.PATCH(
      makeRequest("/api/backups", "PATCH", token, {
        enabled: true,
        frequency: "weekly",
        retentionCount: 5,
        destinationDir: backupDir,
      }),
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()).data;
    expect(patched.settings.frequency).toBe("weekly");
    expect(patched.settings.retentionCount).toBe(5);
    expect(patched.effectiveDestinationDir).toBe(backupDir);
    expect(patched.scheduleLabel).toBe("Weekly on Sunday at 2:00 AM");

    // Verify /api/jobs reflects the dynamic backup schedule.
    const jobsRes = await jobsRoute.GET(makeRequest("/api/jobs", "GET", token));
    expect(jobsRes.status).toBe(200);
    const jobsBody = await jobsRes.json();
    const backupJob = jobsBody.data.find((j: { id: string }) => j.id === "backup");
    expect(backupJob).toBeTruthy();
    expect(backupJob.scheduleLabel).toBe("Weekly on Sunday at 2:00 AM");
  });
});

describe("POST /api/backups/run and GET /api/backups/[filename]/download", () => {
  it("runs a real backup, serves it with hardened download headers, rejects traversal/symlinks, and handles 409", async () => {
    const token = await tokenFor("admin");
    const backupDir = makeTempDir("home-cms-api-dl-");

    await backupsRoute.PATCH(
      makeRequest("/api/backups", "PATCH", token, { destinationDir: backupDir, retentionCount: 3 }),
    );

    const runRes = await runBackupRoute.POST(makeRequest("/api/backups/run", "POST", token));
    expect(runRes.status).toBe(200);
    const runBody = await runRes.json();
    expect(runBody.error).toBeNull();
    expect(runBody.data.job.id).toBe("backup");
    expect(runBody.data.job.lastStatus).toBe("success");
    expect(runBody.data.overview.backups).toHaveLength(1);
    expect(runBody.data.overview.lastRun.integrityStatus).toBe("ok");

    const filename: string = runBody.data.overview.backups[0].filename;
    expect(existsSync(join(backupDir, filename))).toBe(true);

    // Download the archive and check security headers + valid tar.gz payload
    const dlRes = await downloadBackupRoute.GET(
      makeRequest(`/api/backups/${filename}/download`, "GET", token),
      { params: Promise.resolve({ filename }) },
    );
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers.get("content-type")).toBe("application/gzip");
    expect(dlRes.headers.get("content-disposition")).toBe(`attachment; filename="${filename}"`);
    expect(dlRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(dlRes.headers.get("cache-control")).toBe("no-store");

    const downloadedBytes = Buffer.from(await dlRes.arrayBuffer());
    const tempArchive = join(backupDir, "downloaded-check.tar.gz");
    writeFileSync(tempArchive, downloadedBytes);
    const entries = await readTarGzArchive(tempArchive);
    expect(entries.map((e) => e.name)).toContain("home-cms.db");
    expect(entries.map((e) => e.name)).toContain("backup-manifest.json");

    // Traversal and bad filenames return 400
    for (const bad of ["../home-cms.db", "sub/home-cms-backup-2026.tar.gz", "home-cms.db"]) {
      const badRes = await downloadBackupRoute.GET(
        makeRequest(`/api/backups/${encodeURIComponent(bad)}/download`, "GET", token),
        { params: Promise.resolve({ filename: bad }) },
      );
      expect(badRes.status).toBe(400);
    }

    // Missing valid filename returns 404
    const missing = "home-cms-backup-1999-01-01T00-00-00-000Z.tar.gz";
    expect(
      (
        await downloadBackupRoute.GET(
          makeRequest(`/api/backups/${missing}/download`, "GET", token),
          { params: Promise.resolve({ filename: missing }) },
        )
      ).status,
    ).toBe(404);

    // Symlink inside backup dir must be rejected (404)
    const outsideTarget = join(makeTempDir("home-cms-outside-"), "secret.txt");
    writeFileSync(outsideTarget, "outside");
    const symlinkName = "home-cms-backup-2020-01-01T00-00-00-000Z.tar.gz";
    try {
      symlinkSync(outsideTarget, join(backupDir, symlinkName));
      expect(
        (
          await downloadBackupRoute.GET(
            makeRequest(`/api/backups/${symlinkName}/download`, "GET", token),
            { params: Promise.resolve({ filename: symlinkName }) },
          )
        ).status,
      ).toBe(404);
    } catch {
      // Windows without Developer Mode may disallow symlinks in unprivileged contexts.
    }

    // 409 when backup job is already running
    await db.update(scheduledJobs).set({ lastStatus: "running" });
    const conflictRes = await runBackupRoute.POST(makeRequest("/api/backups/run", "POST", token));
    expect(conflictRes.status).toBe(409);
    expect((await conflictRes.json()).error.code).toBe("CONFLICT");
  });
});
