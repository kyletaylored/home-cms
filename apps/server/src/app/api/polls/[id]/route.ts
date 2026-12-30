import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { deletePoll } from "@/lib/polls/service";
import { respond } from "@/lib/api/response";

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  return respond(async () => {
    await deletePoll(params.id);
    return {};
  });
}
