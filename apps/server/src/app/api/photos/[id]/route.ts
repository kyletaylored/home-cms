import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { hasRole } from "@/lib/auth/rbac";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import type { User } from "@/lib/db/schema";
import { deletePhoto, updatePhoto } from "@/lib/photos/service";
import { respond } from "@/lib/api/response";

const editor = async (user: User) => ({ memberId: await memberIdOfUser(user.id), manager: hasRole(user, "family_manager") });

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(async () => updatePhoto(params.id, body, await editor(authResult.user)));
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return respond(async () => {
    await deletePhoto(params.id, await editor(authResult.user));
    return {};
  });
}
