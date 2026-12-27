import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { addMealPlanEntry } from "@/lib/planner/service";
import { respond } from "@/lib/api/response";

export async function POST(request: NextRequest, props: { params: Promise<{ planId: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  return respond(() => addMealPlanEntry(params.planId, body), 201);
}
