import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { getUpdateStatus, UPDATE_CHECK_JOB_ID } from "@/lib/updates/update-check";
import { runJob } from "@/lib/jobs/runner";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const outcome = await runJob(UPDATE_CHECK_JOB_ID, { trigger: "manual" });
  if (!outcome.started) {
    if (outcome.reason === "not_found") {
      return err(ErrorCodes.NOT_FOUND, "Update check job is not registered", 404);
    }
    return err(ErrorCodes.CONFLICT, "An update check is already running", 409);
  }

  const status = await getUpdateStatus();
  return ok({ job: outcome.job, status });
}
