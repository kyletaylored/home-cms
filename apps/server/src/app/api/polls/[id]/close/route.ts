import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { closePoll } from "@/lib/polls/service";
import { pollViewer } from "@/lib/polls/viewer";
import { respond } from "@/lib/api/response";

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  return respond(async () => closePoll(params.id, (await pollViewer(authResult.user, request.cookies.get("kiosk_mode")?.value)).memberId));
}
