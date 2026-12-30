import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import { createPoll, getPolls } from "@/lib/polls/service";
import { pollViewer } from "@/lib/polls/viewer";
import { ok, respond } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return ok(await getPolls((await pollViewer(authResult.user, request.cookies.get("kiosk_mode")?.value)).memberId));
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  return respond(async () => createPoll(body, await memberIdOfUser(authResult.user.id)), 201);
}
