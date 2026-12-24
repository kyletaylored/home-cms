import { type NextRequest } from "next/server";
import { UpdateBackupSettingsSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { getBackupOverview, updateBackupSettings } from "@/lib/backups/backup";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const overview = await getBackupOverview();
  return ok(overview);
}

export async function PATCH(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = UpdateBackupSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid backup settings", 400);
  }

  const updated = await updateBackupSettings(parsed.data);
  if (!updated.ok) {
    return err(ErrorCodes.VALIDATION_ERROR, updated.error, 400);
  }

  const overview = await getBackupOverview();
  return ok(overview);
}
