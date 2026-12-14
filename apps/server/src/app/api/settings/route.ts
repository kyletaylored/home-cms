import { type NextRequest } from "next/server";
import { UpdateSettingsSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { settings, SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

/**
 * Settings that must never leave the server or be written raw through this route: every encrypted secret
 * (`*_encrypted` plus its `*_iv`) and every hash (`*_hash`). Matched by suffix so a new secret is covered
 * as soon as it follows the key naming in the settings schema, with no list to keep in step. Secrets are
 * set through their own routes, which validate and encrypt them.
 */
function isSensitiveKey(key: string): boolean {
  return key.endsWith("_encrypted") || key.endsWith("_iv") || key.endsWith("_hash");
}

function publicSettings(rows: { key: string; value: string | null }[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (isSensitiveKey(row.key)) continue;
    result[row.key] = row.value ?? "";
  }
  return result;
}

function isValidTimeZone(value: string): boolean {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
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

  const timezone = parsed.data[SETTING_KEYS.HOUSEHOLD_TIMEZONE];
  if (timezone !== undefined && !isValidTimeZone(timezone)) {
    return err(ErrorCodes.VALIDATION_ERROR, "household_timezone must be an IANA time zone, like America/Chicago", 400);
  }

  for (const [key, value] of Object.entries(parsed.data)) {
    await setSetting(key, value);
  }

  return ok(publicSettings(await db.select().from(settings)));
}
