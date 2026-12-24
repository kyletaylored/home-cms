import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { listJobs } from "@/lib/jobs/runner";
import { ok } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const jobs = await listJobs();
  return ok(jobs);
}
