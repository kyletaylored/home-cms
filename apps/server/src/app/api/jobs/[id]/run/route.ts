import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { runJob } from "@/lib/jobs/runner";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

const JobIdParamSchema = z.string().min(1).max(64).regex(/^[a-z0-9-]+$/);

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const params = await props.params;
  const parsedId = JobIdParamSchema.safeParse(params.id);
  if (!parsedId.success) {
    return err(ErrorCodes.NOT_FOUND, "Unknown job", 404);
  }

  const outcome = await runJob(parsedId.data, { trigger: "manual" });
  if (!outcome.started) {
    if (outcome.reason === "not_found") {
      return err(ErrorCodes.NOT_FOUND, `Unknown job "${parsedId.data}"`, 404);
    }
    return err(ErrorCodes.CONFLICT, `Job "${parsedId.data}" is already running`, 409);
  }

  return ok(outcome.job);
}
