import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { listAssistantActions } from "@/lib/mcp/connections";
import { paginated } from "@/lib/api/response";

function positiveInt(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return parsed > 0 ? parsed : fallback;
}

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const { searchParams } = new URL(request.url);
  const page = Math.min(positiveInt(searchParams.get("page"), 1), 1_000_000); // a larger offset is more than SQLite takes
  const limit = Math.min(positiveInt(searchParams.get("limit"), 20), 100);
  const { items, total } = await listAssistantActions(page, limit);
  return paginated(items, total, page, limit);
}
