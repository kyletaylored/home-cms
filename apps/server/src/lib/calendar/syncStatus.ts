import { desc, eq, isNotNull, sql } from "drizzle-orm";
import type {
  CalendarSyncConflictDetail,
  CalendarSyncErrorInfo,
  CalendarSyncStatus,
} from "@home-cms/shared";
import { db } from "@/lib/db/client";
import {
  calendarEvents,
  calendarSyncConflicts,
  googleCalendarSyncState,
  scheduledJobs,
  SETTING_KEYS,
  users,
} from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";

const MAX_RECENT_CONFLICTS = 10;

const NOT_LINKED_RE = /not linked|no google calendar connected|no linked google account/i;
const AUTH_EXPIRED_RE =
  /refresh google access token|invalid_grant|unauthorized|\b401\b|token.*expired|revoked|insufficient authentication/i;
const NOT_CONFIGURED_RE = /oauth is not configured|not configured/i;
const RATE_LIMITED_RE = /rate.?limit|quota|\b429\b/i;
const API_ERROR_RE = /google (?:list|insert|update|delete) events failed|failed to list calendars|calendar api request failed|\b(?:403|404|500|502|503|504)\b/i;

/**
 * Maps any sync error (thrown Error, upstream message, or persisted job error)
 * into a safe, user-facing summary with no OAuth tokens, secrets, URLs, or stack traces.
 */
export function sanitizeCalendarSyncError(error: unknown): CalendarSyncErrorInfo {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";

  if (NOT_LINKED_RE.test(raw)) {
    return {
      code: "not_linked",
      message: "Google Calendar is not connected. Connect with Google to enable syncing.",
      needsReconnect: true,
    };
  }

  if (NOT_CONFIGURED_RE.test(raw)) {
    return {
      code: "not_configured",
      message: "Google OAuth is not configured. Add OAuth credentials in Settings to sync.",
      needsReconnect: false,
    };
  }

  if (AUTH_EXPIRED_RE.test(raw)) {
    return {
      code: "auth_expired",
      message: "Google Calendar authorization expired or was revoked. Reconnect with Google to resume syncing.",
      needsReconnect: true,
    };
  }

  if (RATE_LIMITED_RE.test(raw)) {
    return {
      code: "rate_limited",
      message: "Google Calendar rate limit reached. Sync will retry automatically.",
      needsReconnect: false,
    };
  }

  if (API_ERROR_RE.test(raw)) {
    return {
      code: "api_error",
      message: "Google Calendar returned an error. Try syncing again in a moment.",
      needsReconnect: false,
    };
  }

  return {
    code: "unknown",
    message: "Google Calendar sync failed. Try again in a moment.",
    needsReconnect: false,
  };
}

function parseDiscardedSnapshot(raw: string): { title: string; startAt: string; endAt: string } {
  try {
    const parsed = JSON.parse(raw) as { title?: unknown; startAt?: unknown; endAt?: unknown };
    return {
      title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title : "Untitled event",
      startAt: typeof parsed.startAt === "string" ? parsed.startAt : "",
      endAt: typeof parsed.endAt === "string" ? parsed.endAt : "",
    };
  } catch {
    return { title: "Untitled event", startAt: "", endAt: "" };
  }
}

/**
 * Reads the household's current Google Calendar sync status, last error (sanitized),
 * and recent resolved conflicts from existing tables — no schema changes required.
 */
export async function getCalendarSyncStatus(): Promise<CalendarSyncStatus> {
  const [enabledRaw, linkedRows, stateRows, jobRow, conflictCountRow, conflictRows] = await Promise.all([
    getSetting(SETTING_KEYS.GCAL_ENABLED),
    db
      .select({ id: users.id })
      .from(users)
      .where(isNotNull(users.googleRefreshToken))
      .limit(1),
    db
      .select({
        lastPolledAt: googleCalendarSyncState.lastPolledAt,
        lastFullSyncAt: googleCalendarSyncState.lastFullSyncAt,
      })
      .from(googleCalendarSyncState)
      .orderBy(desc(googleCalendarSyncState.lastPolledAt))
      .limit(1),
    db.query.scheduledJobs.findFirst({ where: eq(scheduledJobs.id, "calendar-sync") }),
    db
      .select({ count: sql<number>`count(*)` })
      .from(calendarSyncConflicts),
    db
      .select({
        id: calendarSyncConflicts.id,
        calendarEventId: calendarSyncConflicts.calendarEventId,
        resolvedAt: calendarSyncConflicts.resolvedAt,
        keptSide: calendarSyncConflicts.keptSide,
        discardedSnapshot: calendarSyncConflicts.discardedSnapshot,
        eventTitle: calendarEvents.title,
      })
      .from(calendarSyncConflicts)
      .innerJoin(calendarEvents, eq(calendarSyncConflicts.calendarEventId, calendarEvents.id))
      .orderBy(desc(calendarSyncConflicts.resolvedAt))
      .limit(MAX_RECENT_CONFLICTS),
  ]);

  const enabled = enabledRaw === "1";
  const connected = linkedRows.length > 0;
  const syncState = stateRows[0] ?? null;
  const lastSyncedAt = syncState?.lastPolledAt ?? null;
  const lastFullSyncAt = syncState?.lastFullSyncAt ?? null;
  const lastAttemptAt = jobRow?.lastFinishedAt ?? jobRow?.lastStartedAt ?? lastSyncedAt;
  const lastSummary = jobRow?.lastSummary ?? null;
  const conflictCount = Number(conflictCountRow[0]?.count ?? 0);

  const conflicts: CalendarSyncConflictDetail[] = conflictRows.map((row) => ({
    id: row.id,
    calendarEventId: row.calendarEventId,
    eventTitle: row.eventTitle,
    resolvedAt: row.resolvedAt ?? "",
    keptSide: row.keptSide === "google" ? "google" : "local",
    discardedSnapshot: parseDiscardedSnapshot(row.discardedSnapshot),
  }));

  const error =
    jobRow?.lastStatus === "failed"
      ? sanitizeCalendarSyncError(jobRow.lastError ?? "Calendar sync failed")
      : null;

  let status: CalendarSyncStatus["status"];
  if (!enabled) {
    status = "disabled";
  } else if (!connected) {
    status = "disconnected";
  } else if (error) {
    status = "error";
  } else if (conflictCount > 0) {
    status = "conflict";
  } else if (lastSyncedAt || jobRow?.lastStatus === "success") {
    status = "ok";
  } else {
    status = "idle";
  }

  return {
    enabled,
    connected,
    status,
    lastSyncedAt,
    lastAttemptAt,
    lastFullSyncAt,
    lastSummary,
    error,
    conflictCount,
    conflicts,
  };
}
