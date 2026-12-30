import Link from "next/link";
import { CalendarCheck, Check, CircleAlert, Heart, Star, TriangleAlert } from "lucide-react";
import type { Recipe, AvoidanceFlag } from "@home-cms/shared";
import { ComplexityBadge } from "@/components/complexity-badge";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { RecipePhoto } from "@/components/recipe-photo";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function RecipeCard({
  recipe,
  avoidanceFlags,
  size = "default",
  favorite = false,
  selected = false,
  incomplete = false,
  inPlanner = false,
  linked = true,
  menu,
}: {
  recipe: Recipe;
  avoidanceFlags?: AvoidanceFlag[];
  size?: "default" | "compact";
  /** Marked as a favourite: a heart on the photo, with "Favourite" for screen readers. */
  favorite?: boolean;
  /** Picked in a selection flow: a ring and a check. */
  selected?: boolean;
  /** Missing ingredients or steps: says "Needs details". */
  incomplete?: boolean;
  /** Already in this week's plan. */
  inPlanner?: boolean;
  /** False where the whole card is already a button, as when picking a meal: a link inside it would steal the tap. */
  linked?: boolean;
  /** A menu trigger (Edit, then Delete last), placed top right on the photo. */
  menu?: React.ReactNode;
}) {
  const flags = avoidanceFlags ?? recipe.avoidanceFlags ?? [];

  if (size === "compact") {
    const hardAvoidance = flags.some((flag) => flag.severity === "avoid");
    const avoidanceTitle = flags.length
      ? flags
          .map((f) =>
            f.groupId && f.matchedIngredientName
              ? `${f.memberName} ${f.severity}s ${f.avoidanceValue} (${f.matchedIngredientName})`
              : `${f.memberName} ${f.severity}s ${f.avoidanceValue}`,
          )
          .join("; ")
      : undefined;
    return (
      <Link
        href={`/recipes/${recipe.id}`}
        className="block overflow-hidden rounded-md bg-background text-xs text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[day=today]/day:bg-card group-data-[day=today]/day:hover:bg-secondary group-data-[day=today]/day:focus-visible:ring-primary-strong-foreground"
      >
        {/* Decorative: the name is right below it. */}
        {recipe.imageUrl && <RecipePhoto src={recipe.imageUrl} alt="" className="h-28 group-data-[day=today]/day:h-32 xl:h-14 xl:group-data-[day=today]/day:h-28" />}
        <div className="flex min-h-14 flex-col justify-center gap-1 p-2">
        <div className="flex items-start justify-between gap-1">
          <span className="line-clamp-2 break-words text-sm font-semibold group-data-[day=today]/day:text-[17px] group-data-[day=today]/day:leading-6">{recipe.name}</span>
          {flags.length > 0 && (
            <TriangleAlert
              aria-label={avoidanceTitle}
              className={hardAvoidance ? "mt-0.5 h-4 w-4 shrink-0 text-destructive" : "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"}
            />
          )}
        </div>
        {recipe.cuisine && <span className="truncate capitalize text-muted-foreground">{recipe.cuisine}</span>}
        </div>
      </Link>
    );
  }

  return (
    <Card className={cn("relative flex h-full flex-col overflow-hidden", selected && "ring-2 ring-primary")}>
      <RecipePhoto src={recipe.imageUrl} alt={recipe.name} />
      {(favorite || selected) && (
        <div className="absolute left-2 top-2 flex gap-1">
          {favorite && (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-card text-primary">
              <Heart className="h-4 w-4 fill-current" aria-hidden />
              <span className="sr-only">Favourite</span>
            </span>
          )}
          {selected && (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="h-4 w-4" aria-hidden />
              <span className="sr-only">Selected</span>
            </span>
          )}
        </div>
      )}
      {menu && <div className="absolute right-2 top-2 z-10">{menu}</div>}
      <CardHeader>
        <CardTitle>
          {linked ? (
            // The link's ::after covers the card, so a tap anywhere on it opens the recipe.
            <Link
              href={`/recipes/${recipe.id}`}
              className="line-clamp-2 after:absolute after:inset-0 after:rounded-lg after:content-[''] hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {recipe.name}
            </Link>
          ) : (
            <span className="line-clamp-2">{recipe.name}</span>
          )}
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
          {inPlanner && (
            <span className="flex items-center gap-1">
              <CalendarCheck className="h-4 w-4" aria-hidden /> In this week&apos;s plan
            </span>
          )}
          {incomplete && (
            <span className="flex items-center gap-1">
              <CircleAlert className="h-4 w-4" aria-hidden /> Needs details
            </span>
          )}
        </div>
        <AvoidanceFlagList flags={flags} />
      </CardContent>
    </Card>
  );
}

/** The loading shape of the default card: same photo frame, title and meta rows, so nothing jumps when data arrives. */
export function RecipeCardSkeleton() {
  return (
    <Card aria-busy="true" className="flex h-full flex-col overflow-hidden">
      <span className="sr-only">Loading recipe</span>
      <Skeleton className="h-32 w-full rounded-none" />
      <CardHeader>
        <Skeleton className="h-5 w-3/4" />
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
      </CardContent>
    </Card>
  );
}
