import Link from "next/link";
import { TriangleAlert, Star, Image as ImageIcon } from "lucide-react";
import type { Recipe, AvoidanceFlag } from "@home-cms/shared";
import { ComplexityBadge } from "@/components/complexity-badge";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function RecipeCard({
  recipe,
  avoidanceFlags,
  size = "default",
}: {
  recipe: Recipe;
  avoidanceFlags?: AvoidanceFlag[];
  size?: "default" | "compact";
}) {
  const flags = avoidanceFlags ?? recipe.avoidanceFlags ?? [];

  if (size === "compact") {
    const hardAvoidance = flags.some((flag) => flag.severity === "avoid");
    const avoidanceTitle = flags.length
      ? flags.map((f) => `${f.memberName} ${f.severity}s ${f.avoidanceValue}`).join("; ")
      : undefined;
    return (
      <Link
        href={`/recipes/${recipe.id}`}
        className="flex min-h-16 flex-col justify-center gap-1 rounded-lg border border-border bg-card p-2 text-xs transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-start justify-between gap-1">
          <span className="line-clamp-2 font-medium">{recipe.name}</span>
          {flags.length > 0 && (
            <TriangleAlert
              aria-label={avoidanceTitle}
              className={hardAvoidance ? "mt-0.5 h-4 w-4 shrink-0 text-destructive" : "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"}
            />
          )}
        </div>
        {recipe.cuisine && <span className="truncate text-muted-foreground">{recipe.cuisine}</span>}
      </Link>
    );
  }

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      {recipe.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- external Pexels URLs or locally-uploaded files, not optimizable Next assets
        <img src={recipe.imageUrl} alt={recipe.name} className="h-32 w-full object-cover" />
      ) : (
        // Keeps the photo slot so every card has the same shape; a photo added later drops straight in.
        <div className="flex h-32 flex-col items-center justify-center gap-1 bg-secondary text-muted-foreground">
          <ImageIcon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          <span className="text-xs">No photo yet</span>
        </div>
      )}
      <CardHeader>
        <CardTitle className="text-base">
          <Link href={`/recipes/${recipe.id}`} className="line-clamp-2 hover:underline">
            {recipe.name}
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2">
        {recipe.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{recipe.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {recipe.complexity !== null && <ComplexityBadge complexity={recipe.complexity} />}
          {recipe.cuisine && <span className="capitalize">{recipe.cuisine}</span>}
          {recipe.avgRating !== null && recipe.avgRating !== undefined && (
            <span className="flex items-center gap-1 tabular-nums">
              <Star className="h-4 w-4" /> {recipe.avgRating.toFixed(1)}
            </span>
          )}
        </div>
        <AvoidanceFlagList flags={flags} />
      </CardContent>
    </Card>
  );
}
