import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { scheduledJobs, settings, SETTING_KEYS, users } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { signAccessToken } from "@/lib/auth/jwt";
import { resetJobRunnerStateForTests } from "@/lib/jobs/runner";
import { UPDATE_CHECK_JOB_ID } from "@/lib/updates/update-check";
import * as updatesRoute from "./route";
import * as checkRoute from "./check/route";

type Role = "admin" | "family_manager" | "household_member";

async function tokenFor(role: Role) {
  const id = randomUUID();
  const suffix = id.slice(0, 8);
  await db.insert(users).values({
    id,
    name: `Updates API ${role} ${suffix}`,
    username: `updates-api-${role}-${suffix}`,
    passwordHash: "not-a-real-hash",
    role,
  });
  return signAccessToken(id);
}

function makeRequest(path: string, method: "GET" | "PATCH" | "POST", token?: string, body?: unknown) {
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
  await db.delete(settings).where(eq(settings.key, SETTING_KEYS.UPDATE_CHECK_STATE));
  await setSetting(SETTING_KEYS.UPDATE_CHECK_ENABLED, "1");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("updates API auth and RBAC", () => {
  it("returns 401 without a token", async () => {
    expect((await updatesRoute.GET(makeRequest("/api/updates", "GET"))).status).toBe(401);
    expect((await updatesRoute.PATCH(makeRequest("/api/updates", "PATCH", undefined, { enabled: false }))).status).toBe(401);
    expect((await checkRoute.POST(makeRequest("/api/updates/check", "POST"))).status).toBe(401);
  });

  it("returns 403 for non-admin roles", async () => {
    for (const role of ["household_member", "family_manager"] as const) {
      const token = await tokenFor(role);
      const getRes = await updatesRoute.GET(makeRequest("/api/updates", "GET", token));
      const patchRes = await updatesRoute.PATCH(makeRequest("/api/updates", "PATCH", token, { enabled: false }));
      const postRes = await checkRoute.POST(makeRequest("/api/updates/check", "POST", token));

      expect(getRes.status).toBe(403);
      expect(patchRes.status).toBe(403);
      expect(postRes.status).toBe(403);
    }
  });
});

describe("updates API admin flows", () => {
  it("returns status for admin and toggles enabled via PATCH", async () => {
    const token = await tokenFor("admin");

    const getRes = await updatesRoute.GET(makeRequest("/api/updates", "GET", token));
    expect(getRes.status).toBe(200);
    const getBody = await getRes.json();
    expect(getBody.error).toBeNull();
    expect(getBody.data.enabled).toBe(true);
    expect(getBody.data.currentVersion).toBeTruthy();

    const patchRes = await updatesRoute.PATCH(makeRequest("/api/updates", "PATCH", token, { enabled: false }));
    expect(patchRes.status).toBe(200);
    const patchBody = await patchRes.json();
    expect(patchBody.data.enabled).toBe(false);
    expect(patchBody.data.nextCheckAt).toBeNull();
  });

  it("returns 400 with static error message on invalid PATCH body", async () => {
    const token = await tokenFor("admin");
    const res = await updatesRoute.PATCH(makeRequest("/api/updates", "PATCH", token, { enabled: "nope" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.message).toBe("Invalid update check settings");
  });

  it("runs a manual check cleanly even when GitHub is offline", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    const token = await tokenFor("admin");
    const res = await checkRoute.POST(makeRequest("/api/updates/check", "POST", token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(body.data.job.id).toBe(UPDATE_CHECK_JOB_ID);
    expect(body.data.job.lastStatus).toBe("success");
    expect(body.data.status.lastOutcome).toBe("unavailable");
  });

  it("returns 409 if an update check is already running", async () => {
    await db.insert(scheduledJobs).values({
      id: UPDATE_CHECK_JOB_ID,
      lastStatus: "running",
      lastStartedAt: new Date().toISOString(),
    });

    const token = await tokenFor("admin");
    const res = await checkRoute.POST(makeRequest("/api/updates/check", "POST", token));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("CONFLICT");
  });
});
