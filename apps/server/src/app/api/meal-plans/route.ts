import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { getOrCreateMealPlan } from "@/lib/planner/service";
import { err, respond } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const weekStart = new URL(request.url).searchParams.get("week_start");
  if (!weekStart) {
    return err(ErrorCodes.VALIDATION_ERROR, "week_start is required", 400);
  }
  return respond(() => getOrCreateMealPlan(weekStart, authResult.user.id));
}
