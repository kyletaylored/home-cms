import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import { createTask, listTasks } from "@/lib/tasks/service";
import { ok, respond } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return ok(await listTasks());
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(async () => createTask(body, await memberIdOfUser(authResult.user.id)), 201);
}
