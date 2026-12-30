import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateMealRatingSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { mealRatings, recipes } from "@/lib/db/schema";
import { householdToday } from "@/lib/date-household";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const ratings = await db
    .select()
    .from(mealRatings)
    .where(eq(mealRatings.recipeId, params.id));
  return ok(ratings);
}

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const recipe = await db.query.recipes.findFirst({
    where: eq(recipes.id, params.id),
  });
  if (!recipe) return err(ErrorCodes.NOT_FOUND, "Recipe not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = CreateMealRatingSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const values = {
    id: randomUUID(),
    recipeId: params.id,
    rating: parsed.data.rating,
    ratedBy: parsed.data.ratedBy,
    ratedByMemberId: parsed.data.ratedByMemberId ?? null,
    notes: parsed.data.notes ?? null,
    cookedOn: parsed.data.cookedOn ?? (await householdToday()),
  };
  const [rating] = await db.insert(mealRatings).values(values).returning();

  return ok(rating, 201);
}
