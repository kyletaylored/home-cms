import { type NextRequest, NextResponse } from "next/server";
import {
  GenerateRecipeRequestSchema,
  GeneratedRecipeSchema,
} from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { generateWithActiveProvider } from "@/lib/ai/activeProvider";
import { buildRecipePrompt } from "@/lib/ai/prompt-builder";
import { findCatalogMatch } from "@/lib/recipes/catalog-match";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = GenerateRecipeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid recipe generation request", 400);
  }

  const { system, user } = await buildRecipePrompt({
    userPrompt: parsed.data.prompt,
    constraints: parsed.data.constraints,
    cuisine: parsed.data.cuisine,
    excludeRecipeNames: parsed.data.excludeRecipeNames,
  });

  const rawText = await generateWithActiveProvider({ system, user });
  if (!rawText) {
    return err(ErrorCodes.AI_NOT_CONFIGURED, "No AI provider is configured, or the request failed", 400);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        data: { raw: rawText },
        error: { code: ErrorCodes.AI_PARSE_FAILED, message: "Failed to parse AI response as JSON" },
      },
      { status: 422 },
    );
  }

  const validated = GeneratedRecipeSchema.safeParse(parsedJson);
  if (!validated.success) {
    return NextResponse.json(
      {
        data: { raw: rawText },
        error: {
          code: ErrorCodes.AI_PARSE_FAILED,
          message: "AI response did not match the expected recipe format",
        },
      },
      { status: 422 },
    );
  }

  const ingredientsWithCatalogMatch = await Promise.all(
    validated.data.ingredients.map(async (ingredient) => ({
      ...ingredient,
      catalogMatch: await findCatalogMatch(ingredient.name, { stripNotes: false }),
    })),
  );

  const recipe = {
    name: validated.data.name,
    description: validated.data.description,
    instructions: validated.data.instructions,
    servings: validated.data.servings,
    prepMinutes: validated.data.prep_minutes,
    cookMinutes: validated.data.cook_minutes,
    complexity: validated.data.complexity,
    kidFriendly: validated.data.kid_friendly ? 1 : 0,
    cuisine: validated.data.cuisine,
    foodGroups: validated.data.food_groups,
    tags: validated.data.tags,
    source: "ai" as const,
    ingredients: ingredientsWithCatalogMatch,
  };

  return ok({ recipe, raw: rawText });
}
