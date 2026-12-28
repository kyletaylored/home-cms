import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import { setShoppingCheck } from "@/lib/shopping/checks";
import { respond } from "@/lib/api/response";

export async function PUT(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(async () => setShoppingCheck(body, await memberIdOfUser(authResult.user.id)));
}
