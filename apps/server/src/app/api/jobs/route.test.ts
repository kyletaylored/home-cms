import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { scheduledJobs, SETTING_KEYS, users } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { signAccessToken } from "@/lib/auth/jwt";
import { resetJobRunnerStateForTests } from "@/lib/jobs/runner";
import * as jobsRoute from "./route";
import * as runJobRoute from "./[id]/run/route";

type Role = "admin" | "family_manager" | "household_member";

async function tokenFor(role: Role) {
  const id = randomUUID();
  const suffix = id.slice(0, 8);
  await db.insert(users).values({
    id,
    name: `Jobs API ${role} ${suffix}`,
    username: `jobs-api-${role}-${suffix}`,
    passwordHash: "not-a-real-hash",
    role,
  });
  return signAccessToken(id);
}

function makeRequest(path: string, method: "GET" | "POST", token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest(`http://localhost${path}`, { method, headers });
}

beforeEach(async () => {
  resetJobRunnerStateForTests();
  await db.delete(scheduledJobs);
  await setSetting(SETTING_KEYS.GCAL_ENABLED, "0");
});

describe("GET /api/jobs", () => {
  it("returns 401 without a token", async () => {
    const res = await jobsRoute.GET(makeRequest("/api/jobs", "GET"));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("returns 403 for non-admin roles", async () => {
    for (const role of ["household_member", "family_manager"] as const) {
      const token = await tokenFor(role);
      const res = await jobsRoute.GET(makeRequest("/api/jobs", "GET", token));
      expect(res.status).toBe(403);
      expect((await res.json()).error.code).toBe("FORBIDDEN");
    }
  });

  it("returns all code-defined jobs for an admin", async () => {
    const token = await tokenFor("admin");
    const res = await jobsRoute.GET(makeRequest("/api/jobs", "GET", token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    const ids = body.data.map((job: { id: string }) => job.id);
    expect(ids).toContain("calendar-sync");
    expect(ids).toContain("cleanup");
  });
});

describe("POST /api/jobs/[id]/run", () => {
  it("returns 401 without a token", async () => {
    const res = await runJobRoute.POST(makeRequest("/api/jobs/cleanup/run", "POST"), {
      params: Promise.resolve({ id: "cleanup" }),
    });
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin roles", async () => {
    for (const role of ["household_member", "family_manager"] as const) {
      const token = await tokenFor(role);
      const res = await runJobRoute.POST(makeRequest("/api/jobs/cleanup/run", "POST", token), {
        params: Promise.resolve({ id: "cleanup" }),
      });
      expect(res.status).toBe(403);
      expect((await res.json()).error.code).toBe("FORBIDDEN");
    }
  });

  it("returns 404 for unknown or malformed job ids", async () => {
    const token = await tokenFor("admin");
    for (const badId of ["does-not-exist", "bad_id!"]) {
      const res = await runJobRoute.POST(makeRequest(`/api/jobs/${badId}/run`, "POST", token), {
        params: Promise.resolve({ id: badId }),
      });
      expect(res.status).toBe(404);
      expect((await res.json()).error.code).toBe("NOT_FOUND");
    }
  });

  it("runs calendar-sync when disabled and returns skipped status with a clear message", async () => {
    const token = await tokenFor("admin");
    const res = await runJobRoute.POST(makeRequest("/api/jobs/calendar-sync/run", "POST", token), {
      params: Promise.resolve({ id: "calendar-sync" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(body.data.id).toBe("calendar-sync");
    expect(body.data.lastStatus).toBe("skipped");
    expect(body.data.lastSummary).toBe("Google Calendar sync is turned off");
  });

  it("runs calendar-sync when enabled with no connected account and returns skipped status", async () => {
    await db.update(users).set({ googleRefreshToken: null });
    await setSetting(SETTING_KEYS.GCAL_ENABLED, "1");
    const token = await tokenFor("admin");
    const res = await runJobRoute.POST(makeRequest("/api/jobs/calendar-sync/run", "POST", token), {
      params: Promise.resolve({ id: "calendar-sync" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(body.data.id).toBe("calendar-sync");
    expect(body.data.lastStatus).toBe("skipped");
    expect(body.data.lastSummary).toBe("No Google Calendar connected");
  });

  it("returns 409 if the job is already running", async () => {
    await db.insert(scheduledJobs).values({
      id: "cleanup",
      lastStatus: "running",
      lastStartedAt: new Date().toISOString(),
    });

    const token = await tokenFor("admin");
    const res = await runJobRoute.POST(makeRequest("/api/jobs/cleanup/run", "POST", token), {
      params: Promise.resolve({ id: "cleanup" }),
    });
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("CONFLICT");
  });
});
