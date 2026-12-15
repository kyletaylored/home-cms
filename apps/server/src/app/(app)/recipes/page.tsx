import Link from "next/link";
import { CUISINES } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { recipes as recipesTable } from "@/lib/db/schema";
import { and, eq, like, gte, lte, sql } from "drizzle-orm";
import { serializeRecipe } from "@/lib/recipes/serialize";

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
  await requireUser();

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

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(recipesTable)
      .where(whereClause)
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ count: sql<number>`count(*)` }).from(recipesTable).where(whereClause),
  ]);
  const items = await Promise.all(rows.map((r) => serializeRecipe(r)));
  const total = totalRows[0]?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  function buildQuery(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const merged = { ...searchParams, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value) params.set(key, value);
    }
    return `/recipes?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Recipes</h1>
        <div className="flex gap-2">
          <Link href="/recipes/generate">
            <Button variant="outline">Generate with AI</Button>
          </Link>
          <Link href="/recipes/new">
            <Button>New recipe</Button>
          </Link>
        </div>
      </div>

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

      {items.length === 0 && (
        <p className="text-sm text-muted-foreground">No recipes match your filters.</p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={buildQuery({ page: String(p) })}
              className={`rounded-md px-3 py-2 text-sm tabular-nums ${p === page ? "bg-primary text-primary-foreground" : "border"}`}
            >
              {p}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
