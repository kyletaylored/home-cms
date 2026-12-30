"use client";

import { useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { FOOD_GROUPS, MEMBER_COLORS } from "@home-cms/shared";
import type { AvoidanceFlag, Recipe } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { ComplexityBadge } from "@/components/complexity-badge";
import { NutritionWidget } from "@/components/dashboard/widgets/nutrition-widget";
import { IngredientAutocomplete } from "@/components/ingredient-autocomplete";
import { MemberDot } from "@/components/member-dot";
import { PageHeader } from "@/components/page-header";
import { RecipeCard, RecipeCardSkeleton } from "@/components/recipe-card";
import { RecipeIngredientGroup } from "@/components/recipe-ingredient-group";
import { RecipeIngredientRow } from "@/components/recipe-ingredient-row";
import { RecipeMeta } from "@/components/recipe-meta";
import { RecipePhoto } from "@/components/recipe-photo";
import { RecipeSteps } from "@/components/recipe-steps";
import { Section, Specimen } from "./specimen";
import { ScreenShots } from "./screen-shots";

// Sample photos are drawn here so the page never calls a third-party image host. Black at low opacity on
// the transparent background, so the photo frame's own fill shows through. The top and bottom bars make the
// crop visible: a portrait photo keeps its middle and loses them.
function samplePhoto(width: number, height: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height / 8}" fill-opacity="0.35"/>` +
    `<rect y="${height - height / 8}" width="${width}" height="${height / 8}" fill-opacity="0.35"/>` +
    `<circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) / 3}" fill-opacity="0.2"/>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
const LANDSCAPE = samplePhoto(600, 400);
const PORTRAIT = samplePhoto(300, 600);

const NOW = "2026-01-05T00:00:00.000Z";
function recipe(over: Partial<Recipe>): Recipe {
  return {
    id: "demo",
    name: "Lemon chicken with rice",
    description: "Sheet-pan chicken and a squeeze of lemon. One tray, little washing up.",
    instructions: null,
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 35,
    complexity: 2,
    kidFriendly: 1,
    cuisine: "mediterranean",
    foodGroups: ["protein", "grain"],
    tags: [],
    source: "user",
    imageUrl: LANDSCAPE,
    createdByMemberId: null,
    createdAt: NOW,
    updatedAt: NOW,
    avgRating: 4.5,
    avoidanceFlags: [],
    ...over,
  };
}

const [BLUE] = MEMBER_COLORS;
const FLAGS: AvoidanceFlag[] = [
  { memberId: "m1", memberName: "Juno", avoidanceValue: "mushrooms", severity: "avoid" },
  { memberId: "m2", memberName: "Sam", avoidanceValue: "olives", severity: "dislike" },
];

function RowMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="icon" aria-label="Recipe actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function RecipeCardSection() {
  const base = recipe({});
  return (
    <Section
      id="recipe-card"
      title="Recipe card"
      description="How a recipe appears in the list, the picker and the planner. It is a photo, a name, a few facts and anyone who won't eat it."
    >
      <ScreenShots screen="recipes" title="Recipes" />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Specimen label="Default" source="components/recipe-card.tsx" rule="Photo, name, description, then complexity, cuisine and rating. The name is the only link.">
          <RecipeCard recipe={base} />
        </Specimen>
        <Specimen label="Avoidance flags" source="components/avoidance-flag.tsx" rule="Each flag names the person and what they avoid, so it never relies on colour. A hard avoid has destructive text; a dislike is muted.">
          <RecipeCard recipe={recipe({ id: "mushroom", name: "Mushroom stroganoff" })} avoidanceFlags={FLAGS} />
        </Specimen>
        <Specimen label="Loading" source="RecipeCardSkeleton" rule="Same photo frame, title and meta rows as the real card, so nothing moves when the data arrives.">
          <RecipeCardSkeleton />
        </Specimen>
        <Specimen label="No photo" rule="The frame stays and says &ldquo;No photo yet&rdquo;. Every card keeps one shape, and a photo added later drops in.">
          <RecipeCard recipe={recipe({ id: "plain", name: "Cheese toastie", imageUrl: null, avgRating: null })} />
        </Specimen>
        <Specimen label="Photo did not load" source="components/recipe-photo.tsx" rule="A broken file falls back to the same frame with &ldquo;Photo did not load&rdquo;, not a broken-image icon.">
          <RecipeCard recipe={recipe({ id: "broken", name: "Pancakes", imageUrl: "/definitely-missing-photo.jpg" })} />
        </Specimen>
        <Specimen label="Favourite" source="favorite" rule="A heart on the photo, with &ldquo;Favourite&rdquo; for screen readers. It marks the household's pick, not one person's, so it carries no member colour.">
          <RecipeCard recipe={recipe({ id: "fav", name: "Friday pizza" })} favorite />
        </Specimen>
        <Specimen label="Selected" source="selected" rule="For pick lists. A leaf-green ring and a check, plus &ldquo;Selected&rdquo; for screen readers, so the state is not only a colour.">
          <RecipeCard recipe={recipe({ id: "sel", name: "Veg curry" })} selected />
        </Specimen>
        <Specimen label="Incomplete and in the planner" source="incomplete, inPlanner" rule="Facts about the recipe's state sit in the meta row with an icon and words. Incomplete means it lacks ingredients or steps.">
          <RecipeCard recipe={recipe({ id: "state", name: "Taco night", avgRating: null })} incomplete inPlanner />
        </Specimen>
        <Specimen label="With a menu" source="menu" rule="The card takes the menu button, never builds one. Keep it to Edit and Delete, with Delete last. The button is a tap target of 44px or more.">
          <RecipeCard recipe={recipe({ id: "menu", name: "Chilli" })} menu={<RowMenu />} />
        </Specimen>
        <Specimen label="Compact" source="size=&quot;compact&quot;" rule="The planner's cell: name, cuisine and a triangle if anyone avoids it. No photo, at least 64px tall." className="sm:col-span-2 lg:col-span-1">
          <div className="max-w-48">
            <RecipeCard recipe={recipe({ id: "compact", name: "Mushroom stroganoff" })} size="compact" avoidanceFlags={FLAGS} />
          </div>
        </Specimen>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Photo crop"
          source="components/recipe-photo.tsx"
          rule="One rule: a fixed-height frame, full width, object-cover, centred. A portrait photo loses its top and bottom, never its middle, and is never stretched or letterboxed."
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="overflow-hidden rounded-lg border">
              <RecipePhoto src={LANDSCAPE} alt="A landscape photo" />
            </div>
            <div className="overflow-hidden rounded-lg border">
              <RecipePhoto src={PORTRAIT} alt="A portrait photo, cropped to the middle" />
            </div>
          </div>
        </Specimen>
        <Specimen label="Complexity" source="components/complexity-badge.tsx" rule="A word, not a number or a colour: the label names how much effort it takes.">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <ComplexityBadge key={n} complexity={n} />
            ))}
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function RecipeDetailSection() {
  return (
    <Section
      id="recipe-detail"
      title="Recipe detail"
      description="One recipe, top to bottom: the photo, the facts, who can't eat it, what to buy, then the steps. Ratings close the page."
    >
      <ScreenShots screen="recipe-detail" title="Recipe detail" />

      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Hero photo"
          source="components/recipe-photo.tsx, variant hero"
          rule="The same crop rule as the card, taller: 256px on phones, 320px from 768px. The photo picker sits in its top right corner."
        >
          <div className="overflow-hidden rounded-lg border">
            <RecipePhoto src={PORTRAIT} alt="A portrait photo, cropped to the middle" variant="hero" />
          </div>
        </Specimen>
        <Specimen
          label="Header and facts"
          source="components/recipe-meta.tsx"
          rule="The name and one-line description go in a PageHeader. Facts follow in one wrapping row, each with an icon and a word. &ldquo;Added by&rdquo; names the person in text."
        >
          <div className="space-y-4">
            <PageHeader className="mb-0" title="Lemon chicken with rice" description="Sheet-pan chicken and a squeeze of lemon." />
            <Card>
              <CardContent className="pt-6">
                <RecipeMeta
                  prepMinutes={10}
                  cookMinutes={35}
                  servings={4}
                  avgRating={4.5}
                  ratingCount={6}
                  complexity={2}
                  cuisine="mediterranean"
                  addedBy="Maple"
                />
              </CardContent>
            </Card>
          </div>
        </Specimen>
        <Specimen
          label="Avoidance flags"
          source="components/avoidance-flag.tsx"
          rule="Sit directly under the facts, before the ingredients, so nobody cooks it before seeing them. Name and food, in words."
        >
          <AvoidanceFlagList flags={FLAGS} />
        </Specimen>
        <Specimen
          label="Ingredients"
          source="components/recipe-ingredient-group.tsx"
          rule="Split by what to buy and what is probably in the cupboard. Each group shows its count and opens on tap."
        >
          <div className="space-y-3">
            <RecipeIngredientGroup
              title="Need to buy"
              defaultOpen
              items={[
                { id: "1", name: "Chicken thighs", quantity: "8", optional: false },
                { id: "2", name: "Lemon", quantity: "2", optional: false },
                { id: "3", name: "Parsley", quantity: "1 bunch", optional: true },
              ]}
            />
            <RecipeIngredientGroup title="Probably have" items={[{ id: "4", name: "Olive oil", quantity: "2 tbsp", optional: false }]} />
          </div>
        </Specimen>
        <Specimen
          label="Steps"
          source="components/recipe-steps.tsx"
          rule="One numbered paragraph per step, the number in a leaf-green disc. With no steps it says &ldquo;No instructions yet.&rdquo;"
          className="md:col-span-2"
        >
          <div className="grid gap-6 md:grid-cols-2">
            <RecipeSteps steps={["Heat the oven to 200C.", "Toss the chicken with oil and lemon, and spread it on a tray.", "Roast for 35 minutes, then rest for five."]} />
            <RecipeSteps steps={[]} />
          </div>
        </Specimen>
        <Specimen
          label="Nutrition coverage"
          source="components/dashboard/widgets/nutrition-widget.tsx"
          isNew
          rule="A Home widget that people add if they want it, never above the week plan. One bar per food group with a goal, and the count is always written beside it."
          className="md:col-span-2"
        >
          <NutritionWidget
            groups={[
              { group: "vegetable", planned: 3, goal: 5 },
              { group: "protein", planned: 4, goal: 4 },
            ]}
          />
        </Specimen>
      </div>
    </Section>
  );
}

export function RecipeFormSection() {
  const [name, setName] = useState("");
  const [groups, setGroups] = useState<string[]>(["protein"]);
  const [quantity, setQuantity] = useState("2");
  const [component, setComponent] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <Section
      id="recipe-form"
      title="Recipe form"
      description="Create a recipe by hand, or generate one with AI and edit it. One column, top to bottom: name, facts, food groups, components, ingredients, then steps."
    >
      <ScreenShots screen="recipe-new" title="New recipe" />

      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Name and description"
          source="Field, Input, Textarea"
          rule="Only the name is required, and the Save button waits for it. Every control has a label, even when a placeholder shows the same words."
        >
          <div className="space-y-4">
            <Field label="Recipe name" required helper="You can change it later.">
              {(c) => <Input {...c} placeholder="Recipe name" value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Textarea aria-label="Description" placeholder="Description" rows={2} />
            <Button type="button" disabled={!name.trim()}>
              Save recipe
            </Button>
          </div>
        </Specimen>
        <Specimen
          label="Food groups"
          source="components/ui/filter-chip.tsx"
          rule="Choose any number. A chosen chip is filled and announced as pressed, not only coloured. Food groups carry no member colour."
        >
          <div className="flex flex-wrap gap-2" role="group" aria-label="Food groups">
            {FOOD_GROUPS.map((g) => (
              <FilterChip
                key={g}
                pressed={groups.includes(g)}
                onPressedChange={() => setGroups((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]))}
                className="capitalize"
              >
                {g}
              </FilterChip>
            ))}
          </div>
        </Specimen>
        <Specimen
          label="Ingredients"
          source="components/ingredient-autocomplete.tsx, recipe-ingredient-row.tsx"
          rule="Search the catalogue, pick one, and it becomes a row with a quantity and an optional component. Picking clears the search. Offline shows &ldquo;No matches&rdquo;."
          className="md:col-span-2"
        >
          <div className="space-y-3">
            <IngredientAutocomplete onSelect={(item) => setPicked(item.name)} />
            <p className="text-sm text-muted-foreground">
              Search needs the server, so this page cannot show results. {picked && `You picked ${picked}.`}
            </p>
            <RecipeIngredientRow
              name="Chicken thighs"
              quantity={quantity}
              componentIndex={component}
              componentOptions={["Chicken", "Rice"]}
              onQuantityChange={setQuantity}
              onComponentChange={setComponent}
            />
          </div>
        </Specimen>
        <Specimen
          label="Added by"
          rule="A recipe belongs to a household member, not a login. Show them with their dot and name together, never the dot alone."
          className="md:col-span-2"
        >
          <p className="flex items-center gap-2 text-sm">
            <MemberDot color={BLUE} /> Added by Maple
          </p>
        </Specimen>
      </div>
    </Section>
  );
}
