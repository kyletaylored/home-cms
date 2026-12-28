import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NEED_TO_BUY_CATEGORIES } from "@home-cms/shared";
import { hasRole, isChild } from "@/lib/auth/rbac";
import { requireUserOrDevice } from "@/lib/auth/session";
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
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { RecipePhoto } from "@/components/recipe-photo";
import { RecipeMeta } from "@/components/recipe-meta";
import { RecipeIngredientGroup } from "@/components/recipe-ingredient-group";
import { RecipeSteps } from "@/components/recipe-steps";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { Card, CardContent } from "@/components/ui/card";
import { RatingForm } from "./rating-form";
import { ImagePicker } from "./image-picker";
import { RecipeDetailActions } from "./recipe-actions";
import { buildRecipeJsonLd, serializeJsonLd } from "./recipe-schema";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PageBody } from "@/components/page-body";

function parseSteps(instructions: string | null): string[] {
  if (!instructions) return [];
  return instructions
    .split("\n")
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, "").trim())
    .filter(Boolean);
}

export default async function RecipeDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const actor = await requireUserOrDevice();
  const canManage = actor.kind === "user" && hasRole(actor.user, "family_manager");
  const canRate = actor.kind === "user" && !isChild(actor.user);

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
    <PageBody width="reading">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <Breadcrumbs parent={{ href: "/recipes", label: "Recipes" }} current={serialized.name} />

      <div className="relative overflow-hidden rounded-lg border">
        <RecipePhoto src={serialized.imageUrl} alt={serialized.name} variant="hero" />
        {canRate && (
          <div className="absolute right-3 top-3">
            <ImagePicker recipeId={recipe.id} recipeName={serialized.name} />
          </div>
        )}
      </div>

      <PageHeader
        title={serialized.name}
        description={serialized.description}
        actions={canManage ? <RecipeDetailActions recipe={serialized} /> : undefined}
      />

      <Card>
        <CardContent className="pt-6">
          <RecipeMeta
            prepMinutes={serialized.prepMinutes}
            cookMinutes={serialized.cookMinutes}
            servings={serialized.servings}
            avgRating={avgRating}
            ratingCount={ratings.length}
            complexity={serialized.complexity}
            cuisine={serialized.cuisine}
            addedBy={creator?.name}
          />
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
            <RecipeIngredientGroup title="Need to buy" items={needToBuy} defaultOpen />
            <RecipeIngredientGroup title="Probably have" items={probablyHave} />
          </div>
        </section>

        <section className="md:col-span-2">
          <h2 className="mb-3 text-lg font-medium">Instructions</h2>
          <RecipeSteps steps={steps} />
        </section>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-medium">Ratings</h2>
        {ratings.length === 0 ? (
          <EmptyState
            title="No ratings yet"
            description={canRate ? "Cook this recipe and add the first rating below" : undefined}
            className="mb-4"
          />
        ) : (
          <ul className="mb-4 space-y-1 text-sm">
            {ratings.map((rating) => (
              <li key={rating.id}>
                {"★".repeat(rating.rating)} — {rating.ratedBy}
                {rating.cookedOn ? ` on ${rating.cookedOn}` : ""}
                {rating.notes ? `: ${rating.notes}` : ""}
              </li>
            ))}
          </ul>
        )}
        {canRate && (
          <RatingForm
            recipeId={recipe.id}
            members={members.map((m) => ({ id: m.id, name: m.name }))}
          />
        )}
      </section>
    </PageBody>
  );
}
