import { type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import { createRecipe, searchRecipes } from "@/lib/recipes/service";
import { paginated, respond } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const params = new URL(request.url).searchParams;
  const number = (name: string) => (params.get(name) ? parseInt(params.get(name)!) : undefined);
  const page = Math.max(parseInt(params.get("page") ?? "1"), 1);
  const limit = Math.min(parseInt(params.get("limit") ?? "20"), 100);

  const { items, total } = await searchRecipes({
    search: params.get("search") ?? undefined,
    cuisine: params.get("cuisine") ?? undefined,
    complexityMin: number("complexity_min"),
    complexityMax: number("complexity_max"),
    kidFriendly: number("kid_friendly"),
    foodGroup: params.get("food_group") ?? undefined,
    page,
    limit,
  });
  return paginated(items, total, page, limit);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  return respond(async () => createRecipe(body, await memberIdOfUser(authResult.user.id)), 201);
}
