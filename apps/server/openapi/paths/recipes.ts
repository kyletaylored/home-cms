import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  CreateRecipeSchema,
  CreateMealRatingSchema,
  CreateCatalogItemSchema,
  CreateKidsPickSchema,
  ImportRecipeUrlRequestSchema,
  ImportRecipeUrlResponseSchema,
  ImportRecipeUrlAiResponseSchema,
  BulkFetchRecipeImagesRequestSchema,
  BulkFetchRecipeImagesResponseSchema,
} from "@home-cms/shared";
import { bearerAuth, commonErrors, errorResponse, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

// POST /recipes and PATCH /recipes/{id} accept a body richer than
// CreateRecipeSchema/UpdateRecipeSchema alone — the route also takes the
// recipe's components (sub-recipes/roles) and ingredient lines inline in the
// same request, matching CreateRecipeBodySchema in recipes/route.ts.
const RecipeComponentInputSchema = z.object({
  role: z.string(),
  label: z.string(),
  swappable: z.boolean().optional(),
  sortOrder: z.number().optional(),
});
const RecipeIngredientInputSchema = z.object({
  catalogId: z.string(),
  componentIndex: z.number().nullable().optional(),
  quantity: z.string().nullable().optional(),
  optional: z.boolean().optional(),
});
const CreateRecipeBodySchema = CreateRecipeSchema.extend({
  components: z.array(RecipeComponentInputSchema).default([]),
  ingredients: z.array(RecipeIngredientInputSchema).default([]),
});

const RecipeListQuerySchema = z.object({
  search: z.string().optional().openapi({ description: "Substring match against recipe name" }),
  cuisine: z.string().optional(),
  complexity_min: z.string().optional().openapi({ description: "Integer 1-5, as a string query param" }),
  complexity_max: z.string().optional().openapi({ description: "Integer 1-5, as a string query param" }),
  kid_friendly: z.string().optional().openapi({ description: "\"0\" or \"1\"" }),
  food_group: z.string().optional().openapi({ description: "Matches a single entry inside the stored foodGroups JSON array" }),
  page: z.string().optional().openapi({ description: "Defaults to 1" }),
  limit: z.string().optional().openapi({ description: "Defaults to 20, capped at 100" }),
});

function paginatedResponse<T extends z.ZodType>(itemSchema: T, description: string) {
  return jsonResponse(
    z.object({
      items: z.array(itemSchema),
      total: z.number(),
      page: z.number(),
      limit: z.number(),
    }),
    description,
  );
}

// GET /recipes/{id} attaches components/ingredients/ratings + the computed
// avgRating/avoidanceFlags fields already present (optionally) on
// Schemas.Recipe — see serializeRecipe(recipe, { withComputed: false }) in
// recipes/[id]/route.ts, which the handler then spreads and re-adds
// avgRating/avoidanceFlags onto explicitly.
const RecipeDetailSchema = Schemas.Recipe.extend({
  components: z.array(Schemas.RecipeComponent),
  ingredients: z.array(Schemas.Ingredient),
  ratings: z.array(Schemas.MealRating),
});

// POST /recipes/{id}/ratings and POST /kids-picks both construct and return
// the freshly-inserted row directly in JS (no DB round-trip re-read), so the
// response is missing the `createdAt` column that the DB schema defines with
// a default — omit it here so the documented response matches the actual
// payload instead of the full stored-row shape.
const RatingCreateResponseSchema = Schemas.MealRating.omit({ createdAt: true });
const KidsPickCreateResponseSchema = Schemas.KidsPick.omit({ createdAt: true });

export function registerRecipePaths(registry: OpenAPIRegistry) {
  // --- Recipes ---------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/recipes",
    tags: ["Recipes"],
    summary: "List recipes",
    description:
      "Supports filtering (search/cuisine/complexity range/kid_friendly/food_group) and pagination. " +
      "Each item includes computed avgRating and avoidanceFlags (based on all family members' " +
      "avoidances, not scoped to any one member).",
    security: bearerAuth,
    request: { query: RecipeListQuerySchema },
    responses: {
      200: paginatedResponse(Schemas.Recipe, "Paginated recipe list"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/recipes",
    tags: ["Recipes"],
    summary: "Create a recipe (family_manager+)",
    description:
      "createdByMemberId is derived server-side from the authenticated user's linked family_members " +
      "row, never accepted from the client. Accepts components and ingredients inline alongside the " +
      "core recipe fields.",
    security: bearerAuth,
    request: { body: jsonBody(CreateRecipeBodySchema) },
    responses: {
      201: jsonResponse(Schemas.Recipe, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/recipes/import-url",
    tags: ["Recipes"],
    summary: "Extract a draft recipe from a web address (family_manager+)",
    description:
      "Fetches an HTML page from a public http/https URL (blocking private/local/reserved IPv4 and IPv6 addresses, " +
      "including after redirects, with DNS IP pinning, strict timeout, content-type check, and a 2 MB streaming limit), " +
      "extracts schema.org Recipe JSON-LD, and matches ingredient lines to catalog items by whole name (catalogMatch is null otherwise). " +
      "Does not save to the database or download remote images; returns a draft for user review.",
    security: bearerAuth,
    request: { body: jsonBody(ImportRecipeUrlRequestSchema) },
    responses: {
      200: jsonResponse(ImportRecipeUrlResponseSchema, "Extracted recipe draft"),
      400: errorResponse("Invalid or disallowed URL (VALIDATION_ERROR)"),
      401: commonErrors[401],
      403: commonErrors[403],
      422: errorResponse(
        "Non-HTML response, oversized page, too many redirects, upstream error, or no readable schema.org Recipe found",
        "RECIPE_IMPORT_FAILED",
      ),
      502: errorResponse("Could not reach the web address", "RECIPE_IMPORT_FAILED"),
      504: errorResponse("Request timed out", "RECIPE_IMPORT_FAILED"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/recipes/images/bulk-fetch",
    tags: ["Recipes"],
    summary: "Fetch missing recipe images from Pexels (family_manager+)",
    description:
      "Finds recipes with no imageUrl (optionally filtered by recipeIds, capped at 50 per request), " +
      "searches Pexels sequentially using each recipe's name, validates the image URL is https://images.pexels.com, " +
      "downloads up to 5MB with magic-byte validation, saves the image locally, and updates recipes.imageUrl.",
    security: bearerAuth,
    request: { body: jsonBody(BulkFetchRecipeImagesRequestSchema) },
    responses: {
      200: jsonResponse(BulkFetchRecipeImagesResponseSchema, "Bulk fetch summary"),
      400: errorResponse(
        "Invalid request body (VALIDATION_ERROR) or Pexels API key is not configured (IMAGES_NOT_CONFIGURED)",
      ),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/recipes/import-url/ai",
    tags: ["Recipes"],
    summary: "Extract a draft recipe from a web address with AI fallback (family_manager+)",
    description:
      "Fetches an HTML page using the same SSRF-safe fetcher as POST /recipes/import-url. " +
      "Checks schema.org Recipe JSON-LD first and returns it with extractionMethod \"json-ld\" without calling AI. " +
      "When no JSON-LD Recipe is found, strips non-content HTML to plain text (without sending any household or avoidance data) " +
      "and calls the configured AI provider with a strict timeout and Zod schema validation. " +
      "Matches ingredient lines to catalog items by whole name only (catalogMatch is null otherwise). " +
      "Does not save to the database or download remote images.",
    security: bearerAuth,
    request: { body: jsonBody(ImportRecipeUrlRequestSchema) },
    responses: {
      200: jsonResponse(ImportRecipeUrlAiResponseSchema, "Extracted recipe draft"),
      400: errorResponse(
        "Invalid or disallowed URL (VALIDATION_ERROR), or no AI provider is configured (AI_NOT_CONFIGURED)",
      ),
      401: commonErrors[401],
      403: commonErrors[403],
      422: errorResponse(
        "Non-HTML response, oversized page, too many redirects, upstream error, no recipe found (RECIPE_IMPORT_FAILED), or unreadable AI response (AI_PARSE_FAILED)",
      ),
      502: errorResponse("Could not reach the web address", "RECIPE_IMPORT_FAILED"),
      504: errorResponse(
        "Page fetch or AI extraction timed out",
        "RECIPE_IMPORT_FAILED",
      ),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/recipes/{id}",
    tags: ["Recipes"],
    summary: "Get a recipe with its components, ingredients, and ratings",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(RecipeDetailSchema, "Recipe detail"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/recipes/{id}",
    tags: ["Recipes"],
    summary: "Update a recipe (family_manager+)",
    description:
      "Partial update of core recipe fields only (see UpdateRecipeSchema) — components/ingredients " +
      "are not editable through this route.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(Schemas.UpdateRecipe),
    },
    responses: {
      200: jsonResponse(Schemas.Recipe, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/recipes/{id}",
    tags: ["Recipes"],
    summary: "Delete a recipe (family_manager+)",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/recipes/{id}/image",
    tags: ["Recipes"],
    summary: "Upload a recipe's photo (family_manager+)",
    description:
      "multipart/form-data, not JSON — field name `image`. JPEG/PNG/WebP only, 5MB max. " +
      "Validates the file's actual magic bytes (not the browser-declared Content-Type) and derives " +
      "the saved extension from those bytes. Stored on disk next to the SQLite file (see " +
      "lib/images/uploads.ts) and served back through /api/uploads/*, not Next static file " +
      "serving. Sets the recipe's imageUrl to the new path.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: {
        description: "Image file",
        required: true,
        content: {
          "multipart/form-data": {
            schema: z.object({
              image: z.string().openapi({ format: "binary", description: "JPEG, PNG, or WebP, max 5MB" }),
            }),
          },
        },
      },
    },
    responses: {
      200: jsonResponse(z.object({ imageUrl: z.string() }), "Uploaded"),
      400: errorResponse(
        "Missing `image` field, file bytes are not a supported JPEG/PNG/WebP image, or file over 5MB (see error.message)",
      ),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  // --- Ratings -----------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/recipes/{id}/ratings",
    tags: ["Recipes"],
    summary: "List a recipe's ratings",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.array(Schemas.MealRating), "Ratings for this recipe"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/recipes/{id}/ratings",
    tags: ["Recipes"],
    summary: "Rate a cooked recipe",
    description:
      "Any authenticated household member can rate — no role restriction. Not upsert-by-uniqueness: " +
      "repeated calls create additional rating rows (there's no unique constraint on " +
      "recipeId+ratedByMemberId+cookedOn), which is what feeds avgRating on the recipe.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(CreateMealRatingSchema),
    },
    responses: {
      201: jsonResponse(RatingCreateResponseSchema, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: notFound,
    },
  });

  // --- Ingredient catalog --------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/ingredient-groups",
    tags: ["Catalog"],
    summary: "List ingredient groups (allergens and dietary categories)",
    description:
      "Returns all allergen and dietary groups ordered with common allergens first, including the count of catalog ingredients in each group.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.IngredientGroup), "Ingredient groups with ingredient counts"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/catalog",
    tags: ["Catalog"],
    summary: "Browse or search the ingredient catalog",
    description:
      "Supports searching by name (`search`), filtering by `category` or `groupId`, or browsing the full catalog when omitted. " +
      "Each item includes its linked ingredient groups.",
    security: bearerAuth,
    request: {
      query: z.object({
        search: z.string().optional(),
        category: z.string().optional(),
        groupId: z.string().optional(),
        limit: z.string().optional().openapi({ description: "Defaults to 20 when searching or 500 when browsing, capped at 500" }),
      }),
    },
    responses: {
      200: jsonResponse(z.array(Schemas.CatalogItem), "Matching catalog items"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/catalog",
    tags: ["Catalog"],
    summary: "Add a custom ingredient to the catalog (family_manager+)",
    description:
      "Idempotent by normalized name: if an item with the same lowercased/trimmed name already " +
      "exists, attaches any newly specified `groupIds` and returns that existing item with 200 " +
      "instead of creating a duplicate (isBuiltin: 0 items only originate here; seeded items have isBuiltin: 1).",
    security: bearerAuth,
    request: { body: jsonBody(CreateCatalogItemSchema) },
    responses: {
      200: jsonResponse(Schemas.CatalogItem, "Already existed — returning the existing item"),
      201: jsonResponse(Schemas.CatalogItem, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  // --- Kids' picks ----------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/kids-picks",
    tags: ["Kids Picks"],
    summary: "List a week's kid-submitted recipe picks",
    description: "`week_start` query param is required.",
    security: bearerAuth,
    request: { query: z.object({ week_start: z.string() }) },
    responses: {
      200: jsonResponse(z.array(Schemas.KidsPickWithRecipe), "Picks for the given week, with member name and full recipe joined in"),
      400: commonErrors[400],
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/kids-picks",
    tags: ["Kids Picks"],
    summary: "Submit a kid's recipe pick for a week",
    description:
      "Any grown-up's login can submit for anyone (kids mode typically drives this), a child's login only for " +
      "themselves. Idempotent on (recipeId, memberId, weekStart): a duplicate call returns the " +
      "existing pick with 200 rather than creating a second row.",
    security: bearerAuth,
    request: { body: jsonBody(CreateKidsPickSchema) },
    responses: {
      200: jsonResponse(KidsPickCreateResponseSchema, "Already existed — returning the existing pick"),
      201: jsonResponse(KidsPickCreateResponseSchema, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/kids-picks/{id}",
    tags: ["Kids Picks"],
    summary: "Remove a kid's pick",
    description: "Any grown-up's login can remove any pick, a child's login only their own.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });
}
