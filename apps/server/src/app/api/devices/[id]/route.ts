import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { revokeDevice } from "@/lib/auth/devices";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const revoked = await revokeDevice(params.id);
  if (!revoked) {
    return err(ErrorCodes.NOT_FOUND, "Screen not found", 404);
  }

  return ok(revoked);
}
