import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type {
  CalendarSyncConflictDetail,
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
import { sanitizeCalendarSyncError } from "./syncError";

const MAX_RECENT_CONFLICTS = 10;

/**
 * A conflict row is a record of something already settled, and rows are kept as an audit trail. Only
 * recent ones are worth telling people about, otherwise the notice would never go away.
 */
export const RECENT_CONFLICT_DAYS = 7;

/** SQLite's `datetime('now')` default is UTC without saying so, which browsers would read as local time. */
function toIsoUtc(value: string | null): string {
  if (!value) return "";
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(" ", "T")}Z` : value;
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
export async function getCalendarSyncStatus(now: Date = new Date()): Promise<CalendarSyncStatus> {
  const conflictCutoff = new Date(now.getTime() - RECENT_CONFLICT_DAYS * 24 * 60 * 60 * 1000).toISOString();
  // `datetime()` compares ISO strings and SQLite's own format correctly. A deleted event's conflict no
  // longer matters to anyone.
  const recentConflict = and(
    sql`datetime(${calendarSyncConflicts.resolvedAt}) >= datetime(${conflictCutoff})`,
    isNull(calendarEvents.deletedAt),
  );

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
      .select({ count: sql<number>`count(distinct ${calendarSyncConflicts.calendarEventId})` })
      .from(calendarSyncConflicts)
      .innerJoin(calendarEvents, eq(calendarSyncConflicts.calendarEventId, calendarEvents.id))
      .where(recentConflict),
    db
      .select({
        id: calendarSyncConflicts.id,
        calendarEventId: calendarSyncConflicts.calendarEventId,
        resolvedAt: sql<string>`max(datetime(${calendarSyncConflicts.resolvedAt}))`,
        keptSide: calendarSyncConflicts.keptSide,
        discardedSnapshot: calendarSyncConflicts.discardedSnapshot,
        eventTitle: calendarEvents.title,
      })
      .from(calendarSyncConflicts)
      .innerJoin(calendarEvents, eq(calendarSyncConflicts.calendarEventId, calendarEvents.id))
      .where(recentConflict)
      // One per event: a sync that keeps failing records the same conflict on every run. SQLite takes the other
      // columns from the row that has the max().
      .groupBy(calendarSyncConflicts.calendarEventId)
      .orderBy(desc(sql`max(datetime(${calendarSyncConflicts.resolvedAt}))`))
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
    resolvedAt: toIsoUtc(row.resolvedAt),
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
    running: jobRow?.lastStatus === "running",
    conflictCount,
    conflicts,
  };
}
