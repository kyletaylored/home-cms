import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { findPairRequest } from "@/lib/auth/pair-requests";
import { requireRole } from "@/lib/auth/rbac";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest, props: { params: Promise<{ code: string }> }) {
  const { code } = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const found = findPairRequest(code);
  if (!found) return err(ErrorCodes.NOT_FOUND, "No tablet is waiting with this code", 404);
  return ok(found);
}
