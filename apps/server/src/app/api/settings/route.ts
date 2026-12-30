import { type NextRequest } from "next/server";
import { CustomCodeSchema, IdleScreenSettingsSchema, ThemeSettingsSchema, UpdateSettingsSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { settings, SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";
import { isValidTimeZone } from "@/lib/timezone";
import { followTimeZone } from "@/lib/calendar/followTimeZone";
import { isCalendarSyncRunning } from "@/lib/calendar/syncSettings";
import {
  isValidBackupFrequency,
  isValidRetentionSettingString,
  validateBackupDestination,
} from "@/lib/backups/backup";

/**
 * Settings that must never leave the server or be written raw through this route: every encrypted secret
 * (`*_encrypted` plus its `*_iv`) and every hash (`*_hash`). Matched by suffix so a new secret is covered
 * as soon as it follows the key naming in the settings schema, with no list to keep in step. Secrets are
 * set through their own routes, which validate and encrypt them.
 */
function isSensitiveKey(key: string): boolean {
  return key.endsWith("_encrypted") || key.endsWith("_iv") || key.endsWith("_hash");
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function publicSettings(rows: { key: string; value: string | null }[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (isSensitiveKey(row.key)) continue;
    result[row.key] = row.value ?? "";
  }
  return result;
}

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  return ok(publicSettings(await db.select().from(settings)));
}

export async function PATCH(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = UpdateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  for (const key of Object.keys(parsed.data)) {
    if (isSensitiveKey(key)) {
      return err(
        ErrorCodes.VALIDATION_ERROR,
        `Cannot set "${key}" via this endpoint`,
        400,
      );
    }
  }

  const customCode = CustomCodeSchema.optional().safeParse(parsed.data[SETTING_KEYS.CUSTOM_CODE]);
  if (!customCode.success) {
    return err(ErrorCodes.VALIDATION_ERROR, customCode.error.issues[0]!.message, 400);
  }

  const theme = parsed.data[SETTING_KEYS.THEME];
  if (theme !== undefined) {
    const checked = ThemeSettingsSchema.safeParse(parseJson(theme));
    if (!checked.success) return err(ErrorCodes.VALIDATION_ERROR, "theme must be JSON with surface, accent, corners and mode", 400);
    parsed.data[SETTING_KEYS.THEME] = JSON.stringify(checked.data);
  }

  const idleScreen = parsed.data[SETTING_KEYS.IDLE_SCREEN];
  if (idleScreen !== undefined) {
    const checked = IdleScreenSettingsSchema.safeParse(parseJson(idleScreen));
    if (!checked.success) return err(ErrorCodes.VALIDATION_ERROR, "idle_screen must be JSON with delayMinutes and night", 400);
    parsed.data[SETTING_KEYS.IDLE_SCREEN] = JSON.stringify(checked.data);
  }

  const timezone = parsed.data[SETTING_KEYS.HOUSEHOLD_TIMEZONE];
  if (timezone !== undefined && !isValidTimeZone(timezone)) {
    return err(ErrorCodes.VALIDATION_ERROR, "household_timezone must be an IANA time zone, like America/Chicago", 400);
  }

  const backupEnabled = parsed.data[SETTING_KEYS.BACKUP_ENABLED];
  if (backupEnabled !== undefined && backupEnabled !== "0" && backupEnabled !== "1") {
    return err(ErrorCodes.VALIDATION_ERROR, "backup_enabled must be '0' or '1'", 400);
  }

  const backupFrequency = parsed.data[SETTING_KEYS.BACKUP_FREQUENCY];
  if (backupFrequency !== undefined && !isValidBackupFrequency(backupFrequency)) {
    return err(ErrorCodes.VALIDATION_ERROR, "backup_frequency must be hourly, daily, or weekly", 400);
  }

  const backupRetention = parsed.data[SETTING_KEYS.BACKUP_RETENTION_COUNT];
  if (backupRetention !== undefined && !isValidRetentionSettingString(backupRetention)) {
    return err(ErrorCodes.VALIDATION_ERROR, "backup_retention_count must be an integer between 1 and 90", 400);
  }

  const backupDest = parsed.data[SETTING_KEYS.BACKUP_DESTINATION_DIR];
  if (backupDest !== undefined) {
    const destError = validateBackupDestination(backupDest);
    if (destError) {
      return err(ErrorCodes.VALIDATION_ERROR, destError, 400);
    }
  }

  if ([SETTING_KEYS.GCAL_SYNC_USER_ID, SETTING_KEYS.GCAL_SYNC_CALENDAR_ID].some((key) => key in parsed.data)) {
    return err(ErrorCodes.VALIDATION_ERROR, "Set up calendar sync with PUT /api/settings/calendar-sync", 400);
  }

  if (parsed.data[SETTING_KEYS.UPDATE_CHECK_STATE] !== undefined) {
    return err(ErrorCodes.VALIDATION_ERROR, "Cannot set update_check_state via this endpoint", 400);
  }

  const updateCheckEnabled = parsed.data[SETTING_KEYS.UPDATE_CHECK_ENABLED];
  if (updateCheckEnabled !== undefined && updateCheckEnabled !== "0" && updateCheckEnabled !== "1") {
    return err(ErrorCodes.VALIDATION_ERROR, "update_check_enabled must be '0' or '1'", 400);
  }

  // Last, because it changes something: synced events move to the new time zone's clock.
  if (timezone !== undefined && timezone !== (await getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE))) {
    if (await isCalendarSyncRunning()) {
      return err(ErrorCodes.CONFLICT, "The calendar is syncing now. Try again in a minute", 409);
    }
    await followTimeZone(timezone);
  }

  for (const [key, value] of Object.entries(parsed.data)) {
    const storedValue = key === SETTING_KEYS.BACKUP_DESTINATION_DIR ? value.trim() : value;
    await setSetting(key, storedValue);
  }

  return ok(publicSettings(await db.select().from(settings)));
}
