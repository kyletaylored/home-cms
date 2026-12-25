import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  UPDATE_CHECK_OUTCOMES,
  type JobSchedule,
  type UpdateCheckOutcome,
  type UpdateStatus,
} from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { scheduledJobs, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { computeNextRun, resolveTimeZone } from "@/lib/jobs/schedule";
import { APP_VERSION } from "@/lib/version";
import {
  getReleaseChannel,
  isNewerVersion,
  pickLatestRelease,
  type ReleaseCandidate,
} from "./semver";

export const UPDATE_CHECK_JOB_ID = "update-check";
export const UPDATE_CHECK_SCHEDULE: JobSchedule = { kind: "daily", hour: 4, minute: 0 };
export const GITHUB_REPO = "kyletaylored/home-cms";
export const GITHUB_RELEASES_API_BASE = `https://api.github.com/repos/${GITHUB_REPO}`;
export const GITHUB_RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const DEFAULT_FETCH_TIMEOUT_MS = 10_000;

const GitHubReleaseSchema = z.object({
  tag_name: z.string().min(1),
  html_url: z.string().min(1),
  draft: z.boolean(),
  prerelease: z.boolean(),
  published_at: z.string().nullable().optional(),
});

const GitHubReleasesListSchema = z.array(GitHubReleaseSchema);

const StoredUpdateStateSchema = z.object({
  latestVersion: z.string().nullable(),
  latestTag: z.string().nullable(),
  latestIsPrerelease: z.boolean().nullable(),
  releaseNotesUrl: z.string().nullable(),
  publishedAt: z.string().nullable(),
  lastCheckedAt: z.string().nullable(),
  lastOutcome: z.enum(UPDATE_CHECK_OUTCOMES).nullable(),
  lastNote: z.string().nullable(),
});

type StoredUpdateState = z.infer<typeof StoredUpdateStateSchema>;

const EMPTY_STATE: StoredUpdateState = {
  latestVersion: null,
  latestTag: null,
  latestIsPrerelease: null,
  releaseNotesUrl: null,
  publishedAt: null,
  lastCheckedAt: null,
  lastOutcome: null,
  lastNote: null,
};

/**
 * Accepts only HTTPS release URLs under github.com/kyletaylored/home-cms/
 * with no embedded credentials. Returns null for anything else.
 */
export function sanitizeReleaseNotesUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    if (parsed.hostname.toLowerCase() !== "github.com") return null;
    if (parsed.port !== "") return null;
    if (parsed.username || parsed.password) return null;
    const base = `/${GITHUB_REPO}/releases`;
    if (parsed.pathname !== base && !parsed.pathname.startsWith(`${base}/`)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function isUpdateCheckEnabled(): Promise<boolean> {
  const value = await getSetting(SETTING_KEYS.UPDATE_CHECK_ENABLED);
  return value !== "0";
}

export async function setUpdateCheckEnabled(enabled: boolean): Promise<void> {
  await setSetting(SETTING_KEYS.UPDATE_CHECK_ENABLED, enabled ? "1" : "0");
}

async function readStoredState(): Promise<StoredUpdateState> {
  const raw = await getSetting(SETTING_KEYS.UPDATE_CHECK_STATE);
  if (!raw) return EMPTY_STATE;
  try {
    const parsed = StoredUpdateStateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return EMPTY_STATE;
    return {
      ...parsed.data,
      releaseNotesUrl: sanitizeReleaseNotesUrl(parsed.data.releaseNotesUrl),
    };
  } catch {
    return EMPTY_STATE;
  }
}

async function writeStoredState(state: StoredUpdateState): Promise<void> {
  await setSetting(SETTING_KEYS.UPDATE_CHECK_STATE, JSON.stringify(state));
}

function toReleaseCandidate(item: z.infer<typeof GitHubReleaseSchema>): ReleaseCandidate | null {
  const safeUrl = sanitizeReleaseNotesUrl(item.html_url);
  if (!safeUrl) return null;
  return {
    tagName: item.tag_name,
    htmlUrl: safeUrl,
    draft: item.draft,
    prerelease: item.prerelease,
    publishedAt: item.published_at ?? null,
  };
}

function formatCheckFailureNote(status?: number): string {
  if (status === 403 || status === 429) {
    return "Couldn't check GitHub (rate limited) — will try again tomorrow";
  }
  if (typeof status === "number") {
    return `Couldn't check GitHub (HTTP ${status}) — will try again tomorrow`;
  }
  return "Couldn't reach GitHub — will try again tomorrow";
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

export interface CheckForUpdatesOptions {
  currentVersion?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: Date;
}

export interface UpdateCheckResult {
  outcome: UpdateCheckOutcome;
  summary: string;
  status: UpdateStatus;
}

/**
 * Checks GitHub Releases for a newer version of Home CMS without sending any
 * household data, cookies, tokens, or instance identifiers. Never throws on
 * offline, timeout, rate-limit, or malformed-response failures.
 */
export async function checkForUpdates(
  options: CheckForUpdatesOptions = {},
): Promise<UpdateCheckResult> {
  const currentVersion = options.currentVersion ?? APP_VERSION;
  const channel = getReleaseChannel(currentVersion);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();

  const previous = await readStoredState();
  const url =
    channel === "prerelease"
      ? `${GITHUB_RELEASES_API_BASE}/releases?per_page=10`
      : `${GITHUB_RELEASES_API_BASE}/releases/latest`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  let rawBody: unknown;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "home-cms",
      },
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
    });

    // On the stable channel, GitHub returns 404 when no non-prerelease release exists yet.
    if (response.status === 404 && channel === "stable") {
      const note = "No stable release published yet";
      await writeStoredState({
        ...previous,
        latestVersion: null,
        latestTag: null,
        latestIsPrerelease: null,
        releaseNotesUrl: null,
        publishedAt: null,
        lastCheckedAt: nowIso,
        lastOutcome: "up_to_date",
        lastNote: note,
      });
      const status = await getUpdateStatus({ currentVersion, now });
      return { outcome: "up_to_date", summary: note, status };
    }

    if (!response.ok) {
      const note = formatCheckFailureNote(response.status);
      console.warn(`Update check unavailable: GitHub returned HTTP ${response.status}`);
      await writeStoredState({
        ...previous,
        lastCheckedAt: nowIso,
        lastOutcome: "unavailable",
        lastNote: note,
      });
      const status = await getUpdateStatus({ currentVersion, now });
      return { outcome: "unavailable", summary: note, status };
    }

    try {
      rawBody = await response.json();
    } catch (error) {
      if (isAbortError(error)) throw error;
      const note = "Couldn't check GitHub (unexpected response) — will try again tomorrow";
      console.warn("Update check unavailable: invalid JSON from GitHub");
      await writeStoredState({
        ...previous,
        lastCheckedAt: nowIso,
        lastOutcome: "unavailable",
        lastNote: note,
      });
      const status = await getUpdateStatus({ currentVersion, now });
      return { outcome: "unavailable", summary: note, status };
    }
  } catch (error) {
    const note = isAbortError(error)
      ? "Couldn't reach GitHub (timed out) — will try again tomorrow"
      : "Couldn't reach GitHub — will try again tomorrow";
    console.warn(`Update check unavailable: ${isAbortError(error) ? "timeout" : "network error"}`);
    await writeStoredState({
      ...previous,
      lastCheckedAt: nowIso,
      lastOutcome: "unavailable",
      lastNote: note,
    });
    const status = await getUpdateStatus({ currentVersion, now });
    return { outcome: "unavailable", summary: note, status };
  } finally {
    clearTimeout(timer);
  }

  let candidates: ReleaseCandidate[];
  if (channel === "prerelease") {
    const parsedList = GitHubReleasesListSchema.safeParse(rawBody);
    if (!parsedList.success) {
      const note = "Couldn't check GitHub (unexpected response) — will try again tomorrow";
      console.warn("Update check unavailable: unexpected releases list shape");
      await writeStoredState({
        ...previous,
        lastCheckedAt: nowIso,
        lastOutcome: "unavailable",
        lastNote: note,
      });
      const status = await getUpdateStatus({ currentVersion, now });
      return { outcome: "unavailable", summary: note, status };
    }
    candidates = parsedList.data
      .map(toReleaseCandidate)
      .filter((item): item is ReleaseCandidate => item !== null);
  } else {
    const parsedSingle = GitHubReleaseSchema.safeParse(rawBody);
    if (!parsedSingle.success) {
      const note = "Couldn't check GitHub (unexpected response) — will try again tomorrow";
      console.warn("Update check unavailable: unexpected release shape");
      await writeStoredState({
        ...previous,
        lastCheckedAt: nowIso,
        lastOutcome: "unavailable",
        lastNote: note,
      });
      const status = await getUpdateStatus({ currentVersion, now });
      return { outcome: "unavailable", summary: note, status };
    }
    const candidate = toReleaseCandidate(parsedSingle.data);
    if (!candidate) {
      const note = "Couldn't check GitHub (unexpected response) — will try again tomorrow";
      console.warn("Update check unavailable: unexpected release URL");
      await writeStoredState({
        ...previous,
        lastCheckedAt: nowIso,
        lastOutcome: "unavailable",
        lastNote: note,
      });
      const status = await getUpdateStatus({ currentVersion, now });
      return { outcome: "unavailable", summary: note, status };
    }
    candidates = [candidate];
  }

  const latest = pickLatestRelease(candidates, channel);
  if (!latest) {
    const note =
      channel === "stable"
        ? "No stable release published yet"
        : "No releases published yet";
    await writeStoredState({
      latestVersion: null,
      latestTag: null,
      latestIsPrerelease: null,
      releaseNotesUrl: null,
      publishedAt: null,
      lastCheckedAt: nowIso,
      lastOutcome: "up_to_date",
      lastNote: note,
    });
    const status = await getUpdateStatus({ currentVersion, now });
    return { outcome: "up_to_date", summary: note, status };
  }

  const newer = isNewerVersion(currentVersion, latest.parsed.normalized);
  const outcome: UpdateCheckOutcome = newer ? "update_available" : "up_to_date";
  const summary = newer
    ? `Update available: ${latest.parsed.normalized}`
    : `Up to date (${currentVersion})`;

  await writeStoredState({
    latestVersion: latest.parsed.normalized,
    latestTag: latest.tagName,
    latestIsPrerelease: latest.prerelease,
    releaseNotesUrl: latest.htmlUrl,
    publishedAt: latest.publishedAt,
    lastCheckedAt: nowIso,
    lastOutcome: outcome,
    lastNote: summary,
  });

  const status = await getUpdateStatus({ currentVersion, now });
  return { outcome, summary, status };
}

export interface GetUpdateStatusOptions {
  currentVersion?: string;
  now?: Date;
  timeZone?: string;
}

export async function getUpdateStatus(
  options: GetUpdateStatusOptions = {},
): Promise<UpdateStatus> {
  const currentVersion = options.currentVersion ?? APP_VERSION;
  const channel = getReleaseChannel(currentVersion);
  const now = options.now ?? new Date();
  const enabled = await isUpdateCheckEnabled();
  const stored = await readStoredState();
  const timeZone = resolveTimeZone(
    options.timeZone ?? (await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE)),
  );
  const jobRow = await db.query.scheduledJobs.findFirst({
    where: eq(scheduledJobs.id, UPDATE_CHECK_JOB_ID),
  });

  const anchor = jobRow?.lastStartedAt ? new Date(jobRow.lastStartedAt) : now;
  const validAnchor = Number.isNaN(anchor.getTime()) ? now : anchor;
  const candidateNext = computeNextRun(UPDATE_CHECK_SCHEDULE, validAnchor, timeZone);
  const nextCheck = enabled
    ? candidateNext.getTime() <= now.getTime()
      ? computeNextRun(UPDATE_CHECK_SCHEDULE, now, timeZone)
      : candidateNext
    : null;

  const updateAvailable =
    stored.latestVersion !== null && isNewerVersion(currentVersion, stored.latestVersion);

  return {
    currentVersion,
    channel,
    enabled,
    updateAvailable,
    latestVersion: stored.latestVersion,
    latestTag: stored.latestTag,
    latestIsPrerelease: stored.latestIsPrerelease,
    releaseNotesUrl: sanitizeReleaseNotesUrl(stored.releaseNotesUrl),
    publishedAt: stored.publishedAt,
    lastCheckedAt: stored.lastCheckedAt,
    lastOutcome: stored.lastOutcome,
    lastNote: stored.lastNote,
    nextCheckAt: nextCheck ? nextCheck.toISOString() : null,
  };
}
