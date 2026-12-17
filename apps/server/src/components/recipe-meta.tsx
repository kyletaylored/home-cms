import { ChefHat, Clock, Star, Users } from "lucide-react";
import { ComplexityBadge } from "@/components/complexity-badge";

/** The facts strip on a recipe: times, servings, rating, complexity, cuisine and who added it. Props in, no data fetching. */
export function RecipeMeta({
  prepMinutes,
  cookMinutes,
  servings,
  avgRating,
  ratingCount,
  complexity,
  cuisine,
  addedBy,
}: {
  prepMinutes: number | null;
  cookMinutes: number | null;
  servings: number;
  avgRating: number | null;
  ratingCount: number;
  complexity: number | null;
  cuisine: string | null;
  addedBy?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
      <span className="flex items-center gap-1.5">
        <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
        Prep <span className="font-medium">{prepMinutes ?? 0}m</span>
      </span>
      <span className="flex items-center gap-1.5">
        <ChefHat className="h-4 w-4 text-muted-foreground" aria-hidden />
        Cook <span className="font-medium">{cookMinutes ?? 0}m</span>
      </span>
      <span className="flex items-center gap-1.5">
        <Users className="h-4 w-4 text-muted-foreground" aria-hidden />
        Serves <span className="font-medium">{servings}</span>
      </span>
      {avgRating !== null && (
        <span className="flex items-center gap-1.5">
          <Star className="h-4 w-4 text-muted-foreground" aria-hidden />
          <span className="font-medium">{avgRating.toFixed(1)}</span>
          <span className="text-muted-foreground">({ratingCount})</span>
        </span>
      )}
      {complexity !== null && <ComplexityBadge complexity={complexity} />}
      {cuisine && <span className="capitalize text-muted-foreground">{cuisine}</span>}
      {addedBy && <span className="ml-auto text-muted-foreground">Added by {addedBy}</span>}
    </div>
  );
}
