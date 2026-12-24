import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { listIngredientGroupsWithCounts } from "@/lib/recipes/avoidances";
import { ok } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const groups = await listIngredientGroupsWithCounts();
  return ok(groups);
}
