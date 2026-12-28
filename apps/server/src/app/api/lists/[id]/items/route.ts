import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import { addListItem } from "@/lib/lists/service";
import { respond } from "@/lib/api/response";

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(async () => addListItem(params.id, body, await memberIdOfUser(authResult.user.id)), 201);
}
