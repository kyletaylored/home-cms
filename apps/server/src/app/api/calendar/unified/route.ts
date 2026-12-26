import { type NextRequest } from "next/server";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { getUnifiedRange } from "@/lib/calendar/getUnifiedRange";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const url = new URL(request.url);
  const start = url.searchParams.get("start");
  const end = url.searchParams.get("end");
  if (!start || !end) {
    return err(ErrorCodes.VALIDATION_ERROR, "start and end (ISO dates) are required", 400);
  }

  const items = await getUnifiedRange(start, end);
  return ok(items);
}
