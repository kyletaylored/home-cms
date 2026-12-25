import { describe, it, expect, beforeEach, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { scheduledJobs, settings, SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { JOBS } from "@/lib/jobs/registry";
import { resetJobRunnerStateForTests, tickScheduledJobs } from "@/lib/jobs/runner";
import {
  checkForUpdates,
  getUpdateStatus,
  isUpdateCheckEnabled,
  sanitizeReleaseNotesUrl,
  setUpdateCheckEnabled,
  UPDATE_CHECK_JOB_ID,
} from "./update-check";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(async () => {
  resetJobRunnerStateForTests();
  await db.delete(scheduledJobs);
  await db.delete(settings).where(eq(settings.key, SETTING_KEYS.UPDATE_CHECK_STATE));
  await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "UTC");
  await setSetting(SETTING_KEYS.UPDATE_CHECK_ENABLED, "1");
});

describe("sanitizeReleaseNotesUrl", () => {
  it("allows only HTTPS release URLs for kyletaylored/home-cms on github.com", () => {
    expect(
      sanitizeReleaseNotesUrl("https://github.com/kyletaylored/home-cms/releases/tag/v1.0.0"),
    ).toBe("https://github.com/kyletaylored/home-cms/releases/tag/v1.0.0");
    expect(
      sanitizeReleaseNotesUrl("https://github.com/kyletaylored/home-cms/releases"),
    ).toBe("https://github.com/kyletaylored/home-cms/releases");

    expect(sanitizeReleaseNotesUrl("http://github.com/kyletaylored/home-cms/releases/tag/v1.0.0")).toBeNull();
    expect(sanitizeReleaseNotesUrl("https://github.com:8443/kyletaylored/home-cms/releases/tag/v1.0.0")).toBeNull();
    expect(sanitizeReleaseNotesUrl("https://github.com/kyletaylored/home-cms/releases-evil/tag/v1.0.0")).toBeNull();
    expect(sanitizeReleaseNotesUrl("https://evil.example/kyletaylored/home-cms/releases/tag/v1.0.0")).toBeNull();
    expect(sanitizeReleaseNotesUrl("https://github.com/other/repo/releases/tag/v1.0.0")).toBeNull();
    expect(sanitizeReleaseNotesUrl("https://user:pass@github.com/kyletaylored/home-cms/releases/tag/v1.0.0")).toBeNull();
    expect(sanitizeReleaseNotesUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeReleaseNotesUrl(null)).toBeNull();
  });
});

describe("checkForUpdates", () => {
  it("sends zero household info, no cookies, no auth, and minimal headers", async () => {
    await setSetting(SETTING_KEYS.HOUSEHOLD_NAME, "Secret Family Household");
    await setSetting(SETTING_KEYS.HOUSEHOLD_LOCATION, "60614");

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse([
        {
          tag_name: "v0.9.0-beta.2",
          html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v0.9.0-beta.2",
          draft: false,
          prerelease: true,
          published_at: "2026-07-10T10:00:00Z",
        },
      ]),
    );

    await checkForUpdates({
      currentVersion: "0.9.0-beta.1",
      fetchImpl: fetchMock,
      now: new Date("2026-07-15T04:00:00.000Z"),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.github.com/repos/kyletaylored/home-cms/releases?per_page=10");
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("omit");
    expect(init?.cache).toBe("no-store");
    expect(init?.body).toBeUndefined();

    const headers = init?.headers as Record<string, string>;
    expect(Object.keys(headers).sort()).toEqual(["Accept", "User-Agent"]);
    expect(headers["User-Agent"]).toBe("home-cms");
    expect(headers["Accept"]).toBe("application/vnd.github+json");
    expect(String(url)).not.toContain("Secret");
    expect(String(url)).not.toContain("60614");
    expect(JSON.stringify(headers)).not.toContain("0.9.0-beta.1");
  });

  it("beta channel notifies about newer betas and newer stable releases while ignoring drafts", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse([
        {
          tag_name: "v2.0.0",
          html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v2.0.0",
          draft: true,
          prerelease: false,
          published_at: "2026-07-15T00:00:00Z",
        },
        {
          tag_name: "v0.9.0-beta.2",
          html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v0.9.0-beta.2",
          draft: false,
          prerelease: true,
          published_at: "2026-07-12T00:00:00Z",
        },
        {
          tag_name: "v0.9.0-beta.1",
          html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v0.9.0-beta.1",
          draft: false,
          prerelease: true,
          published_at: "2026-07-01T00:00:00Z",
        },
      ]),
    );

    const betaResult = await checkForUpdates({
      currentVersion: "0.9.0-beta.1",
      fetchImpl: fetchMock,
      now: new Date("2026-07-15T04:00:00.000Z"),
    });
    expect(betaResult.outcome).toBe("update_available");
    expect(betaResult.status.channel).toBe("prerelease");
    expect(betaResult.status.updateAvailable).toBe(true);
    expect(betaResult.status.latestVersion).toBe("0.9.0-beta.2");
    expect(betaResult.status.latestIsPrerelease).toBe(true);

    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        {
          tag_name: "v0.9.0",
          html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v0.9.0",
          draft: false,
          prerelease: false,
          published_at: "2026-07-20T00:00:00Z",
        },
        {
          tag_name: "v0.9.0-beta.2",
          html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v0.9.0-beta.2",
          draft: false,
          prerelease: true,
          published_at: "2026-07-12T00:00:00Z",
        },
      ]),
    );

    const stableFromBeta = await checkForUpdates({
      currentVersion: "0.9.0-beta.2",
      fetchImpl: fetchMock,
      now: new Date("2026-07-21T04:00:00.000Z"),
    });
    expect(stableFromBeta.outcome).toBe("update_available");
    expect(stableFromBeta.status.latestVersion).toBe("0.9.0");
    expect(stableFromBeta.status.latestIsPrerelease).toBe(false);
  });

  it("stable channel queries /releases/latest and ignores prereleases", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        tag_name: "v1.2.0-beta.1",
        html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v1.2.0-beta.1",
        draft: false,
        prerelease: true,
        published_at: "2026-07-14T00:00:00Z",
      }),
    );

    const result = await checkForUpdates({
      currentVersion: "1.0.0",
      fetchImpl: fetchMock,
      now: new Date("2026-07-15T04:00:00.000Z"),
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api.github.com/repos/kyletaylored/home-cms/releases/latest",
    );
    expect(result.outcome).toBe("up_to_date");
    expect(result.status.updateAvailable).toBe(false);
    expect(result.status.latestVersion).toBeNull();
  });

  it("stable channel treats 404 (no stable release yet) calmly", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("Not found", { status: 404 }));

    const result = await checkForUpdates({
      currentVersion: "1.0.0",
      fetchImpl: fetchMock,
      now: new Date("2026-07-15T04:00:00.000Z"),
    });
    expect(result.outcome).toBe("up_to_date");
    expect(result.summary).toBe("No stable release published yet");
    expect(result.status.updateAvailable).toBe(false);
  });

  it("handles offline, timeout, HTTP error, invalid JSON, malformed shape, and untrusted URLs without throwing", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      // First record a known newer version so we confirm subsequent failures keep it.
      const goodFetch = vi.fn<typeof fetch>().mockResolvedValue(
        jsonResponse({
          tag_name: "v1.1.0",
          html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v1.1.0",
          draft: false,
          prerelease: false,
          published_at: "2026-07-10T00:00:00Z",
        }),
      );
      await checkForUpdates({ currentVersion: "1.0.0", fetchImpl: goodFetch });

      const offlineFetch = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
      const offline = await checkForUpdates({ currentVersion: "1.0.0", fetchImpl: offlineFetch });
      expect(offline.outcome).toBe("unavailable");
      expect(offline.status.lastOutcome).toBe("unavailable");
      expect(offline.status.latestVersion).toBe("1.1.0");
      expect(offline.status.updateAvailable).toBe(true);

      const timeoutFetch = vi.fn<typeof fetch>().mockImplementation(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }),
      );
      const timedOut = await checkForUpdates({
        currentVersion: "1.0.0",
        fetchImpl: timeoutFetch,
        timeoutMs: 15,
      });
      expect(timedOut.outcome).toBe("unavailable");
      expect(timedOut.summary).toContain("timed out");

      const bodyTimeoutFetch = vi.fn<typeof fetch>().mockImplementation(
        async (_url, init) =>
          ({
            ok: true,
            status: 200,
            json: () =>
              new Promise((_resolve, reject) => {
                init?.signal?.addEventListener("abort", () => {
                  const err = new Error("aborted while reading body");
                  err.name = "AbortError";
                  reject(err);
                });
              }),
          }) as Response,
      );
      const bodyTimedOut = await checkForUpdates({
        currentVersion: "1.0.0",
        fetchImpl: bodyTimeoutFetch,
        timeoutMs: 15,
      });
      expect(bodyTimedOut.outcome).toBe("unavailable");
      expect(bodyTimedOut.summary).toContain("timed out");

      const http503 = await checkForUpdates({
        currentVersion: "1.0.0",
        fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(new Response("down", { status: 503 })),
      });
      expect(http503.outcome).toBe("unavailable");
      expect(http503.summary).toContain("HTTP 503");

      const badJson = await checkForUpdates({
        currentVersion: "1.0.0",
        fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(new Response("{not-json", { status: 200 })),
      });
      expect(badJson.outcome).toBe("unavailable");

      const badShape = await checkForUpdates({
        currentVersion: "1.0.0",
        fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ unexpected: true })),
      });
      expect(badShape.outcome).toBe("unavailable");

      const evilUrl = await checkForUpdates({
        currentVersion: "1.0.0",
        fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
          jsonResponse({
            tag_name: "v9.9.9",
            html_url: "https://evil.example/kyletaylored/home-cms/releases/tag/v9.9.9",
            draft: false,
            prerelease: false,
          }),
        ),
      });
      expect(evilUrl.outcome).toBe("unavailable");
      expect(evilUrl.status.latestVersion).toBe("1.1.0");
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("recomputes updateAvailable live once running version catches up", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        tag_name: "v1.2.0",
        html_url: "https://github.com/kyletaylored/home-cms/releases/tag/v1.2.0",
        draft: false,
        prerelease: false,
        published_at: "2026-07-10T00:00:00Z",
      }),
    );

    await checkForUpdates({ currentVersion: "1.0.0", fetchImpl: fetchMock });
    expect((await getUpdateStatus({ currentVersion: "1.0.0" })).updateAvailable).toBe(true);
    expect((await getUpdateStatus({ currentVersion: "1.2.0" })).updateAvailable).toBe(false);
    expect((await getUpdateStatus({ currentVersion: "1.3.0" })).updateAvailable).toBe(false);
  });
});

describe("update-check scheduled job integration", () => {
  it("registers the daily update-check job and skips scheduled ticks when disabled", async () => {
    const job = JOBS.find((item) => item.id === UPDATE_CHECK_JOB_ID);
    expect(job).toBeDefined();
    expect(job?.schedule).toEqual({ kind: "daily", hour: 4, minute: 0 });
    expect(await isUpdateCheckEnabled()).toBe(true);

    await setUpdateCheckEnabled(false);
    expect(await isUpdateCheckEnabled()).toBe(false);
    expect(await job?.isEnabled?.()).toBe(false);

    const lastStarted = new Date("2026-07-14T04:00:00.000Z").toISOString();
    await db.insert(scheduledJobs).values({
      id: UPDATE_CHECK_JOB_ID,
      lastStatus: "success",
      lastStartedAt: lastStarted,
    });

    const ranWhenDisabled = await tickScheduledJobs({
      jobs: job ? [job] : [],
      now: new Date("2026-07-15T05:00:00.000Z"),
      trigger: "schedule",
    });
    expect(ranWhenDisabled).toEqual([]);
  });
});
