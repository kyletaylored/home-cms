import { type NextRequest } from "next/server";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { aggregateShoppingList } from "@/lib/shopping/aggregate";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const url = new URL(request.url);
  const weekStart = url.searchParams.get("week_start");
  if (!weekStart) {
    return err(ErrorCodes.VALIDATION_ERROR, "week_start is required", 400);
  }

  const list = await aggregateShoppingList(weekStart);
  return ok(list);
}
