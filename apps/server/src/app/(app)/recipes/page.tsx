import Link from "next/link";
import { StarterPacksDialog } from "@/components/starter-packs-dialog";
import { SearchResults } from "@/components/search-results";
import { EmptyState } from "@/components/empty-state";
import { CUISINES } from "@home-cms/shared";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";
import { RecipeCard } from "@/components/recipe-card";
import { Button } from "@/components/ui/button";
import { requireUserOrDevice } from "@/lib/auth/session";
import { hasRole, isChild } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { recipes as recipesTable } from "@/lib/db/schema";
import { retrievePexelsKey } from "@/lib/images/pexels";
import { and, eq, isNull, like, gte, lte, or, sql } from "drizzle-orm";
import { serializeRecipe } from "@/lib/recipes/serialize";
import { BulkFetchImagesButton } from "./bulk-fetch-images-button";

export default async function RecipesPage(
  props: {
    searchParams: Promise<{
      search?: string;
      cuisine?: string;
      complexity_min?: string;
      complexity_max?: string;
      kid_friendly?: string;
      page?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const actor = await requireUserOrDevice();
  const canManage = actor.kind === "user" && hasRole(actor.user, "family_manager");

  const canAdd = actor.kind === "user" && !isChild(actor.user);

  const conditions = [];
  if (searchParams.search) conditions.push(like(recipesTable.name, `%${searchParams.search}%`));
  if (searchParams.cuisine) conditions.push(eq(recipesTable.cuisine, searchParams.cuisine));
  if (searchParams.complexity_min)
    conditions.push(gte(recipesTable.complexity, parseInt(searchParams.complexity_min)));
  if (searchParams.complexity_max)
    conditions.push(lte(recipesTable.complexity, parseInt(searchParams.complexity_max)));
  if (searchParams.kid_friendly)
    conditions.push(eq(recipesTable.kidFriendly, parseInt(searchParams.kid_friendly)));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const page = Math.max(parseInt(searchParams.page ?? "1"), 1);
  const limit = 20;

  const [rows, totalRows, missingImageRows, pexelsKey, allNames] = await Promise.all([
    db
      .select()
      .from(recipesTable)
      .where(whereClause)
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ count: sql<number>`count(*)` }).from(recipesTable).where(whereClause),
    db
      .select({ count: sql<number>`count(*)` })
      .from(recipesTable)
      .where(or(isNull(recipesTable.imageUrl), eq(recipesTable.imageUrl, ""))),
    retrievePexelsKey(),
    canManage ? db.select({ name: recipesTable.name }).from(recipesTable) : [],
  ]);
  const items = await Promise.all(rows.map((r) => serializeRecipe(r)));
  const total = totalRows[0]?.count ?? 0;
  const missingImageCount = missingImageRows[0]?.count ?? 0;
  const hasPexelsKey = Boolean(pexelsKey);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const hasFilters = Boolean(
    searchParams.search ||
    searchParams.cuisine ||
    searchParams.complexity_min ||
    searchParams.complexity_max ||
    searchParams.kid_friendly,
  );

  function buildQuery(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const merged = { ...searchParams, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value) params.set(key, value);
    }
    return `/recipes?${params.toString()}`;
  }

  return (
    <PageBody>
      <PageHeader
        title="Recipes"
        actions={
          <>
            <BulkFetchImagesButton
              hasPexelsKey={hasPexelsKey}
              missingCount={missingImageCount}
              canManage={canManage}
            />
            {canManage && <StarterPacksDialog kind="recipes" existingNames={allNames.map((recipe) => recipe.name)} />}
            {canAdd && (
              <>
                <Button asChild variant="outline" size="lg">
                  <Link href="/recipes/generate">Generate with AI</Link>
                </Button>
                <Button asChild size="lg">
                  <Link href="/recipes/new">New recipe</Link>
                </Button>
              </>
            )}
          </>
        }
      />

      <form className="flex flex-wrap items-center gap-2" action="/recipes">
        <input
          name="search"
          defaultValue={searchParams.search}
          placeholder="Search recipes"
          className="h-11 min-w-48 flex-1 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <select
          name="cuisine"
          defaultValue={searchParams.cuisine ?? ""}
          className="h-11 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">Any cuisine</option>
          {CUISINES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          name="kid_friendly"
          defaultValue={searchParams.kid_friendly ?? ""}
          className="h-11 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">All recipes</option>
          <option value="1">Kid-friendly only</option>
        </select>
        <Button type="submit" variant="secondary" className="h-11">
          Filter
        </Button>
      </form>

      {total === 0 && !hasFilters ? (
        <EmptyState
          variant="first-use"
          title="No recipes yet"
          description={
            canManage
              ? "Add a pack to start with, or a family favourite of your own"
              : canAdd
                ? "Add a family favourite, or generate one from what's in the pantry."
                : "Recipes added on another device show up here."
          }
          action={
            canAdd && (
              <Button asChild>
                <Link href="/recipes/new">Add a recipe</Link>
              </Button>
            )
          }
        />
      ) : (
        <SearchResults
          query={searchParams.search ?? ""}
          count={total}
          noun="recipe"
          clearAction={
            <Button asChild variant="outline">
              <Link href="/recipes">Clear filters</Link>
            </Button>
          }
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {items.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        </SearchResults>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={buildQuery({ page: String(p) })}
              className={`flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md px-3 py-2 text-sm tabular-nums ${p === page ? "bg-primary text-primary-foreground" : "border"}`}
            >
              {p}
            </Link>
          ))}
        </div>
      )}
    </PageBody>
  );
}
