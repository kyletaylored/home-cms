import { type NextRequest } from "next/server";
import { requireAuth, requireAuthOrDevice } from "@/lib/auth/middleware";
import { deleteListItem, updateListItem } from "@/lib/lists/service";
import { respond } from "@/lib/api/response";

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string; itemId: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(() => updateListItem(params.id, params.itemId, body, { onlyCheck: authResult.kind === "device" }));
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string; itemId: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return respond(async () => {
    await deleteListItem(params.id, params.itemId);
    return {};
  });
}
