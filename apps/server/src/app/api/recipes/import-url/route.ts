import { type NextRequest } from "next/server";
import { inArray } from "drizzle-orm";
import { ImportRecipeUrlRequestSchema, type CatalogItem } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { ingredientCatalog } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";
import { safeFetchHtml, SafeFetchError } from "@/lib/recipes/safe-fetch";
import { parseRecipeFromHtml } from "@/lib/recipes/json-ld-parser";

const MAX_IMPORTED_INGREDIENTS = 100;

function normalizeForCatalogLookup(name: string): string {
  // Strip trailing parenthetical or comma-separated preparation notes for matching.
  return name
    .replace(/\([^()]*\)/g, " ") // not [^)]*: many unclosed "(" would take quadratic time
    .split(",", 1)[0]!
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function toCatalogItem(row: typeof ingredientCatalog.$inferSelect): CatalogItem {
  return {
    id: row.id,
    name: row.name,
    nameNormalized: row.nameNormalized,
    category: row.category,
    isBuiltin: row.isBuiltin ?? 0,
  };
}

/** The name itself, then simple singular and plural forms: the catalog has "eggs" and "onion". */
function nameVariants(name: string): string[] {
  const variants = [name, `${name}s`, `${name}es`];
  if (name.endsWith("ies")) variants.push(`${name.slice(0, -3)}y`);
  if (name.endsWith("y")) variants.push(`${name.slice(0, -1)}ies`);
  if (name.endsWith("es")) variants.push(name.slice(0, -2));
  if (name.endsWith("s")) variants.push(name.slice(0, -1));
  return variants;
}

/**
 * Whole names only. A partial match ("cream" to "sour cream") would look right in the form and could hide something a
 * family member avoids, so anything else goes to the form's list of ingredients to pick by hand.
 */
async function findCatalogMatch(name: string): Promise<CatalogItem | null> {
  const normalized = normalizeForCatalogLookup(name);
  if (!normalized) return null;

  const variants = nameVariants(normalized);
  const rows = await db.select().from(ingredientCatalog).where(inArray(ingredientCatalog.nameNormalized, variants));
  rows.sort((a, b) => variants.indexOf(a.nameNormalized) - variants.indexOf(b.nameNormalized));
  return rows[0] ? toCatalogItem(rows[0]) : null;
}

function mapSafeFetchError(error: SafeFetchError): {
  code: string;
  message: string;
  status: number;
} {
  switch (error.code) {
    case "INVALID_URL":
      return {
        code: ErrorCodes.VALIDATION_ERROR,
        message: "Please enter a valid web address",
        status: 400,
      };
    case "BLOCKED_URL":
      return {
        code: ErrorCodes.VALIDATION_ERROR,
        message: "That web address is not allowed",
        status: 400,
      };
    case "TOO_MANY_REDIRECTS":
      return {
        code: ErrorCodes.RECIPE_IMPORT_FAILED,
        message: "The page redirected too many times",
        status: 422,
      };
    case "UNSUPPORTED_CONTENT_TYPE":
      return {
        code: ErrorCodes.RECIPE_IMPORT_FAILED,
        message: "The address did not return an HTML page",
        status: 422,
      };
    case "RESPONSE_TOO_LARGE":
      return {
        code: ErrorCodes.RECIPE_IMPORT_FAILED,
        message: "The page is too large to import",
        status: 422,
      };
    case "UPSTREAM_ERROR":
      return {
        code: ErrorCodes.RECIPE_IMPORT_FAILED,
        message: "The website returned an error",
        status: 422,
      };
    case "TIMEOUT":
      return {
        code: ErrorCodes.RECIPE_IMPORT_FAILED,
        message: "The page took too long to respond",
        status: 504,
      };
    case "NETWORK_ERROR":
      return {
        code: ErrorCodes.RECIPE_IMPORT_FAILED,
        message: "Could not reach that web address",
        status: 502,
      };
  }
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = ImportRecipeUrlRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Please enter a valid web address", 400);
  }

  let fetchResult;
  try {
    fetchResult = await safeFetchHtml(parsed.data.url);
  } catch (error) {
    if (error instanceof SafeFetchError) {
      const mapped = mapSafeFetchError(error);
      return err(mapped.code, mapped.message, mapped.status);
    }
    return err(ErrorCodes.INTERNAL, "Unexpected error while importing recipe", 500);
  }

  let parsedRecipe;
  try {
    parsedRecipe = parseRecipeFromHtml(fetchResult.html);
  } catch (error) {
    console.error("[recipe-import] Reading the page failed:", error);
    return err(ErrorCodes.RECIPE_IMPORT_FAILED, "The recipe on that page couldn't be read", 422);
  }
  if (!parsedRecipe) {
    return err(
      ErrorCodes.RECIPE_IMPORT_FAILED,
      "No recipe data was found on that page",
      422,
    );
  }

  const limitedIngredients = parsedRecipe.ingredients.slice(0, MAX_IMPORTED_INGREDIENTS);
  const ingredients = await Promise.all(
    limitedIngredients.map(async (ingredient) => ({
      raw: ingredient.raw,
      name: ingredient.name,
      quantity: ingredient.quantity,
      catalogMatch: await findCatalogMatch(ingredient.name),
    })),
  );

  return ok({
    recipe: {
      name: parsedRecipe.name,
      description: parsedRecipe.description,
      instructions: parsedRecipe.instructions,
      servings: parsedRecipe.servings,
      prepMinutes: parsedRecipe.prepMinutes,
      cookMinutes: parsedRecipe.cookMinutes,
      complexity: null,
      kidFriendly: 1,
      cuisine: parsedRecipe.cuisine,
      foodGroups: parsedRecipe.foodGroups,
      tags: parsedRecipe.tags,
      source: fetchResult.finalUrl,
      sourceUrl: fetchResult.finalUrl,
      // Remote images are intentionally not auto-downloaded or hotlinked.
      imageUrl: null,
      ingredients,
    },
    extractionMethod: "json-ld" as const,
  });
}
