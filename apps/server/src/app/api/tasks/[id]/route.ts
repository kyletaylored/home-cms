import { type NextRequest } from "next/server";
import { requireAuth, requireAuthOrDevice } from "@/lib/auth/middleware";
import { deleteTask, getTask, updateTask } from "@/lib/tasks/service";
import { respond } from "@/lib/api/response";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return respond(() => getTask(params.id));
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(() => updateTask(params.id, body, { onlyComplete: authResult.kind === "device" }));
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  return respond(async () => {
    await deleteTask(params.id);
    return {};
  });
}
