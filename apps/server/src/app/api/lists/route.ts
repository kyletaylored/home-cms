import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import { getActiveListsWithItems } from "@/lib/lists/getListsWithItems";
import { createList } from "@/lib/lists/service";
import { ok, respond } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return ok(await getActiveListsWithItems());
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(async () => createList(body, await memberIdOfUser(authResult.user.id)), 201);
}
