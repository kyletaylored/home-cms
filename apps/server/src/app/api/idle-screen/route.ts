import { type NextRequest } from "next/server";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { getIdleScreen } from "@/lib/photos/service";
import { ok } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  return ok(await getIdleScreen());
}
