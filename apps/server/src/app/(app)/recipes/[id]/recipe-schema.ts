import type { Recipe } from "@home-cms/shared";

// Minimal ISO-8601 duration formatter for whole minutes — all we need since
// prep/cook time are stored as integer minutes. https://schema.org/Duration
function minutesToIsoDuration(minutes: number | null): string | undefined {
  if (!minutes || minutes <= 0) return undefined;
  return `PT${minutes}M`;
}

// Our `instructions` field is a single markdown blob rather than discrete
// steps, so split on non-empty lines as a best-effort HowToStep list —
// Google's rich-result docs prefer an array over one long string.
// https://developers.google.com/search/docs/appearance/structured-data/recipe
function toHowToSteps(instructions: string | null) {
  if (!instructions) return undefined;
  const lines = instructions
    .split("\n")
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, "").trim())
    .filter(Boolean);
  if (lines.length === 0) return undefined;
  return lines.map((text) => ({ "@type": "HowToStep" as const, text }));
}

/**
 * Serializes JSON-LD for embedding inside a `<script type="application/ld+json">`
 * tag, escaping `<` so entity-decoded text like `</script>` cannot break out.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildRecipeJsonLd(
  recipe: Recipe,
  options: {
    ingredients: string[];
    avgRating: number | null;
    ratingCount: number;
    authorName?: string;
    siteUrl: string;
  },
) {
  const { ingredients, avgRating, ratingCount, authorName, siteUrl } = options;

  const prepTime = minutesToIsoDuration(recipe.prepMinutes);
  const cookTime = minutesToIsoDuration(recipe.cookMinutes);
  const totalMinutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  const totalTime = minutesToIsoDuration(totalMinutes || null);

  return {
    "@context": "https://schema.org/",
    "@type": "Recipe",
    name: recipe.name,
    image: recipe.imageUrl ? [recipe.imageUrl] : undefined,
    description: recipe.description ?? undefined,
    author: authorName ? { "@type": "Person", name: authorName } : undefined,
    datePublished: recipe.createdAt,
    prepTime,
    cookTime,
    totalTime,
    recipeYield: recipe.servings ? `${recipe.servings} servings` : undefined,
    recipeCategory: recipe.foodGroups.length > 0 ? recipe.foodGroups.join(", ") : undefined,
    recipeCuisine: recipe.cuisine ?? undefined,
    keywords: recipe.tags.length > 0 ? recipe.tags.join(", ") : undefined,
    recipeIngredient: ingredients.length > 0 ? ingredients : undefined,
    recipeInstructions: toHowToSteps(recipe.instructions),
    aggregateRating:
      avgRating !== null && ratingCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(avgRating.toFixed(1)),
            ratingCount,
          }
        : undefined,
    url: `${siteUrl}/recipes/${recipe.id}`,
  };
}
