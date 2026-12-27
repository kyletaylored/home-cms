import { and, desc, isNotNull, lt, notInArray, sql } from "drizzle-orm";
import { ASSISTANT_ACTION_MAX_ROWS, ASSISTANT_ACTION_RETENTION_DAYS } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import {
  assistantActions,
  mcpConnections,
  notifications,
  passwordResetTokens,
  refreshTokens,
} from "@/lib/db/schema";

/**
 * Read notifications are kept for 30 days so the bell dropdown stays useful
 * without letting the table grow forever. Unread notifications are never deleted.
 */
export const NOTIFICATION_RETENTION_DAYS = 30;

export interface CleanupResult {
  deletedRefreshTokens: number;
  deletedPasswordResetTokens: number;
  deletedNotifications: number;
  deletedAssistantActions: number;
  summary: string;
}

/**
 * Deletes expired refresh tokens, expired password reset tokens (used reset
 * tokens are already deleted immediately in `consumePasswordResetToken`), and
 * read notifications older than `NOTIFICATION_RETENTION_DAYS`. Also trims the log of what AI assistants changed, and
 * removes connections that were disconnected longer ago than that log goes back.
 *
 * Uses SQLite's `datetime()` comparator so both ISO strings (`...T...Z`) and
 * SQLite's `datetime('now')` format (`... ...`) compare chronologically.
 */
export async function runCleanupJob(now: Date = new Date()): Promise<CleanupResult> {
  const nowIso = now.toISOString();
  const notificationCutoffIso = new Date(
    now.getTime() - NOTIFICATION_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  const expiredRefresh = await db
    .delete(refreshTokens)
    .where(sql`datetime(${refreshTokens.expiresAt}) < datetime(${nowIso})`);

  const expiredResets = await db
    .delete(passwordResetTokens)
    .where(sql`datetime(${passwordResetTokens.expiresAt}) < datetime(${nowIso})`);

  const oldReadNotifications = await db
    .delete(notifications)
    .where(
      and(
        isNotNull(notifications.readAt),
        sql`datetime(${notifications.readAt}) < datetime(${notificationCutoffIso})`,
      ),
    );

  // Both columns are always written as ISO strings, so they compare as text.
  const assistantCutoffIso = new Date(
    now.getTime() - ASSISTANT_ACTION_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  const oldActions = await db.delete(assistantActions).where(lt(assistantActions.createdAt, assistantCutoffIso));
  const newestActions = db
    .select({ id: assistantActions.id })
    .from(assistantActions)
    .orderBy(desc(assistantActions.createdAt))
    .limit(ASSISTANT_ACTION_MAX_ROWS);
  const surplusActions = await db.delete(assistantActions).where(notInArray(assistantActions.id, newestActions));
  await db.delete(mcpConnections).where(lt(mcpConnections.revokedAt, assistantCutoffIso));

  const deletedRefreshTokens = expiredRefresh.changes;
  const deletedPasswordResetTokens = expiredResets.changes;
  const deletedNotifications = oldReadNotifications.changes;

  const deletedAssistantActions = oldActions.changes + surplusActions.changes;

  const total =
    deletedRefreshTokens + deletedPasswordResetTokens + deletedNotifications + deletedAssistantActions;
  const summary =
    total === 0
      ? "Nothing to clean up"
      : `Removed ${deletedRefreshTokens} session(s), ${deletedPasswordResetTokens} reset token(s), ${deletedNotifications} read notification(s), ${deletedAssistantActions} assistant log entries`;

  return {
    deletedRefreshTokens,
    deletedPasswordResetTokens,
    deletedNotifications,
    deletedAssistantActions,
    summary,
  };
}
