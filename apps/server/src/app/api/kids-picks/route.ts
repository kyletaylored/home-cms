import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { CreateKidsPickSchema } from "@home-cms/shared";
import { childActsForOther } from "@/lib/auth/child-access";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { kidsPicks, familyMembers, recipes } from "@/lib/db/schema";
import { serializeRecipe } from "@/lib/recipes/serialize";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const url = new URL(request.url);
  const weekStart = url.searchParams.get("week_start");
  if (!weekStart) {
    return err(ErrorCodes.VALIDATION_ERROR, "week_start is required", 400);
  }

  const picks = await db
    .select()
    .from(kidsPicks)
    .where(eq(kidsPicks.weekStart, weekStart));

  const withDetails = await Promise.all(
    picks.map(async (pick) => {
      const [member, recipe] = await Promise.all([
        db.query.familyMembers.findFirst({ where: eq(familyMembers.id, pick.memberId) }),
        db.query.recipes.findFirst({ where: eq(recipes.id, pick.recipeId) }),
      ]);
      return {
        id: pick.id,
        recipeId: pick.recipeId,
        memberId: pick.memberId,
        memberName: member?.name ?? "",
        recipe: recipe ? await serializeRecipe(recipe) : null,
      };
    }),
  );

  return ok(withDetails);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = CreateKidsPickSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  if (await childActsForOther(authResult.user, parsed.data.memberId)) {
    return err(ErrorCodes.FORBIDDEN, "You can only pick for yourself", 403);
  }

  const existing = await db
    .select()
    .from(kidsPicks)
    .where(
      and(
        eq(kidsPicks.recipeId, parsed.data.recipeId),
        eq(kidsPicks.memberId, parsed.data.memberId),
        eq(kidsPicks.weekStart, parsed.data.weekStart),
      ),
    )
    .limit(1);
  if (existing.length > 0) return ok(existing[0], 200);

  const values = {
    id: randomUUID(),
    recipeId: parsed.data.recipeId,
    memberId: parsed.data.memberId,
    weekStart: parsed.data.weekStart,
  };
  const [pick] = await db.insert(kidsPicks).values(values).returning();

  return ok(pick, 201);
}
