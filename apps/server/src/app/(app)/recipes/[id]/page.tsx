import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { Clock, ChefHat, Users, Star } from "lucide-react";
import { NEED_TO_BUY_CATEGORIES } from "@home-cms/shared";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import {
  recipes as recipesTable,
  recipeComponents,
  ingredients,
  ingredientCatalog,
  mealRatings,
  familyMembers,
} from "@/lib/db/schema";
import { serializeRecipe, getAvgRating } from "@/lib/recipes/serialize";
import { getAvoidanceFlags } from "@/lib/recipes/filter-by-preferences";
import { ComplexityBadge } from "@/components/complexity-badge";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { Card, CardContent } from "@/components/ui/card";
import { RatingForm } from "./rating-form";
import { ImagePicker } from "./image-picker";
import { buildRecipeJsonLd } from "./recipe-schema";

function parseSteps(instructions: string | null): string[] {
  if (!instructions) return [];
  return instructions
    .split("\n")
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, "").trim())
    .filter(Boolean);
}

export default async function RecipeDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await requireUser();

  const recipe = await db.query.recipes.findFirst({ where: eq(recipesTable.id, params.id) });
  if (!recipe) notFound();

  const [components, recipeIngredients, ratings, avgRating, avoidanceFlags, members] = await Promise.all([
    db.select().from(recipeComponents).where(eq(recipeComponents.recipeId, recipe.id)),
    db
      .select({
        id: ingredients.id,
        componentId: ingredients.componentId,
        quantity: ingredients.quantity,
        optional: ingredients.optional,
        name: ingredientCatalog.name,
        category: ingredientCatalog.category,
      })
      .from(ingredients)
      .innerJoin(ingredientCatalog, eq(ingredients.catalogId, ingredientCatalog.id))
      .where(eq(ingredients.recipeId, recipe.id)),
    db.select().from(mealRatings).where(eq(mealRatings.recipeId, recipe.id)),
    getAvgRating(recipe.id),
    getAvoidanceFlags(recipe.id),
    db.select().from(familyMembers),
  ]);

  const creator = recipe.createdByMemberId
    ? members.find((m) => m.id === recipe.createdByMemberId)
    : undefined;

  const serialized = await serializeRecipe(recipe, { withComputed: false });
  const needToBuy = recipeIngredients.filter((i) => NEED_TO_BUY_CATEGORIES.includes(i.category as never));
  const probablyHave = recipeIngredients.filter((i) => !NEED_TO_BUY_CATEGORIES.includes(i.category as never));
  const steps = parseSteps(serialized.instructions);

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost";
  const protocol = process.env.NODE_ENV === "production" ? "https" : "http";
  const jsonLd = buildRecipeJsonLd(serialized, {
    ingredients: recipeIngredients.map((i) => `${i.quantity ? `${i.quantity} ` : ""}${i.name}`),
    avgRating,
    ratingCount: ratings.length,
    authorName: creator?.name,
    siteUrl: `${protocol}://${host}`,
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="relative overflow-hidden rounded-lg border">
        {serialized.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- external Pexels URLs or locally-uploaded files, not optimizable Next assets
          <img src={serialized.imageUrl} alt={serialized.name} className="h-64 w-full object-cover md:h-80" />
        ) : (
          <div className="flex h-48 items-center justify-center bg-secondary text-5xl md:h-64" aria-hidden>
            🌿
          </div>
        )}
        <div className="absolute right-3 top-3">
          <ImagePicker recipeId={recipe.id} recipeName={serialized.name} />
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{serialized.name}</h1>
        {serialized.description && (
          <p className="mt-2 text-muted-foreground">{serialized.description}</p>
        )}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-6 text-sm">
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-muted-foreground" />
            Prep <span className="font-medium">{serialized.prepMinutes ?? 0}m</span>
          </span>
          <span className="flex items-center gap-1.5">
            <ChefHat className="h-4 w-4 text-muted-foreground" />
            Cook <span className="font-medium">{serialized.cookMinutes ?? 0}m</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-muted-foreground" />
            Serves <span className="font-medium">{serialized.servings}</span>
          </span>
          {avgRating !== null && (
            <span className="flex items-center gap-1.5">
              <Star className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{avgRating.toFixed(1)}</span>
              <span className="text-muted-foreground">({ratings.length})</span>
            </span>
          )}
          {serialized.complexity !== null && <ComplexityBadge complexity={serialized.complexity} />}
          {serialized.cuisine && <span className="capitalize text-muted-foreground">{serialized.cuisine}</span>}
          {creator && <span className="ml-auto text-muted-foreground">Added by {creator.name}</span>}
        </CardContent>
      </Card>

      <div className="mt-2">
        <AvoidanceFlagList flags={avoidanceFlags} />
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        <section className="md:col-span-1">
          <div className="md:sticky md:top-6 md:space-y-4">
            <h2 className="text-lg font-medium">Ingredients</h2>
            {components.length > 0 && (
              <div className="space-y-2">
                {components.map((component) => (
                  <div key={component.id} className="rounded-md border p-2 text-xs text-muted-foreground">
                    {component.label} — {component.role}
                  </div>
                ))}
              </div>
            )}
            <details open className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Need to buy ({needToBuy.length})
              </summary>
              <ul className="mt-2 space-y-1 text-sm">
                {needToBuy.map((i) => (
                  <li key={i.id}>
                    {i.name} {i.quantity ? `— ${i.quantity}` : ""} {i.optional ? "(optional)" : ""}
                  </li>
                ))}
              </ul>
            </details>
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Probably have ({probablyHave.length})
              </summary>
              <ul className="mt-2 space-y-1 text-sm">
                {probablyHave.map((i) => (
                  <li key={i.id}>
                    {i.name} {i.quantity ? `— ${i.quantity}` : ""} {i.optional ? "(optional)" : ""}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </section>

        <section className="md:col-span-2">
          <h2 className="mb-3 text-lg font-medium">Instructions</h2>
          {steps.length > 0 ? (
            <ol className="space-y-4">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 text-sm leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">No instructions yet.</p>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-medium">Ratings</h2>
        <ul className="mb-4 space-y-1 text-sm">
          {ratings.map((rating) => (
            <li key={rating.id}>
              {"★".repeat(rating.rating)} — {rating.ratedBy}
              {rating.cookedOn ? ` on ${rating.cookedOn}` : ""}
              {rating.notes ? `: ${rating.notes}` : ""}
            </li>
          ))}
          {ratings.length === 0 && (
            <li className="text-muted-foreground">No ratings yet.</li>
          )}
        </ul>
        <RatingForm
          recipeId={recipe.id}
          members={members.map((m) => ({ id: m.id, name: m.name }))}
        />
      </section>
    </div>
  );
}
