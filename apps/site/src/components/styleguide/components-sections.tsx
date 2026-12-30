import { ArrowRight, Plus } from "lucide-react";
import type { AvoidanceFlag, Recipe } from "@home-cms/shared";
import { TOUCH_TARGET } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ComplexityBadge } from "@/components/complexity-badge";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { RecipeCard } from "@/components/recipe-card";
import { Section, Specimen } from "./specimen";
import { FormSpecimens } from "./form-specimens";

const VARIANTS = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;
const SIZES = ["sm", "default", "lg"] as const;

export function ButtonsSection() {
  return (
    <Section id="buttons" title="Buttons" description="One primary action per screen area; everything else is quieter.">
      <Specimen
        label="variant x size"
        source="components/ui/button.tsx"
        rule="Default is the one main action. Secondary and outline support it; destructive is only for deleting."
      >
        <div className="space-y-3">
          {VARIANTS.map((variant) => (
            <div key={variant} className="flex flex-wrap items-center gap-3">
              <span className="w-24 shrink-0 font-mono text-xs text-muted-foreground">{variant}</span>
              {SIZES.map((size) => (
                <Button key={size} variant={variant} size={size}>
                  Save
                </Button>
              ))}
              <Button variant={variant} size="icon" aria-label="Add">
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              </Button>
            </div>
          ))}
        </div>
      </Specimen>
      <Specimen
        label={`Kiosk and Kids Mode: ${TOUCH_TARGET.kiosk}px`}
        source="components/ui/button.tsx + className"
        rule={`Touch targets are ${TOUCH_TARGET.default}px minimum, ${TOUCH_TARGET.kiosk}px on kiosk surfaces and in Kids Mode.`}
      >
        <Button className="h-14 px-8 text-base">Done</Button>
      </Specimen>
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="loading"
          isNew
          source="components/ui/button.tsx"
          rule="Swaps the label for a centred spinner at the same width, disables the button and sets aria-busy. Use while a save is in flight."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button loading>Save</Button>
            <Button variant="outline" loading>
              Save
            </Button>
          </div>
        </Specimen>
        <Specimen
          label="Icon with a label"
          isNew
          source="components/ui/button.tsx"
          rule="The button supplies the gap and a 16px icon size, leading or trailing. Don't add mr-2 or ml-2 to the icon."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button>
              <Plus aria-hidden />
              Add dinner
            </Button>
            <Button variant="outline">
              Next week
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </Specimen>
        <Specimen
          label="Icon only"
          source="components/ui/button.tsx"
          rule={'size="icon" is square and must carry an aria-label that names the action, like "Add" or "Delete chore".'}
        >
          <Button variant="outline" size="icon" aria-label="Add dinner">
            <Plus aria-hidden />
          </Button>
        </Specimen>
        <Specimen
          label="Full width"
          source="className"
          rule="w-full. On phones the primary action of a form fills the row (w-full sm:w-auto); beside other buttons it keeps its own width."
        >
          <div className="max-w-[375px] space-y-2">
            <Button className="w-full">Save recipe</Button>
            <Button variant="outline" className="w-full">
              Cancel
            </Button>
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export const FLAGS: AvoidanceFlag[] = [
  { memberId: "m2", memberName: "Kid 1", avoidanceValue: "mushrooms", severity: "dislike" },
  { memberId: "m3", memberName: "Kid 2", avoidanceValue: "peanuts", severity: "avoid" },
];

export function BadgesSection() {
  return (
    <Section id="badges-and-tags" title="Badges and tags" description="Small, quiet and sentence case. They label; they never shout.">
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen label="Badge" source="components/ui/badge.tsx" rule="Default for status, outline for plain facts. Counts are plain numbers, not pills.">
          <div className="flex flex-wrap gap-2">
            <Badge>Planned</Badge>
            <Badge variant="secondary">Draft</Badge>
            <Badge variant="outline">Dinner</Badge>
            <Badge variant="destructive">Overdue</Badge>
          </div>
        </Specimen>
        <Specimen label="ComplexityBadge" source="components/complexity-badge.tsx" rule="Hairline tag, one per recipe, from the shared complexity labels.">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <ComplexityBadge key={n} complexity={n} />
            ))}
          </div>
        </Specimen>
        <Specimen label="AvoidanceFlagList" source="components/avoidance-flag.tsx" rule="Names the person and what to avoid. A hard avoid gets the destructive hairline." className="md:col-span-2">
          <AvoidanceFlagList flags={FLAGS} />
        </Specimen>
      </div>
    </Section>
  );
}

export function FormControlsSection() {
  return (
    <Section id="form-controls" title="Form controls" description="A solid edge at 3:1, controls at 10px radius, labels always visible.">
      <FormSpecimens />
    </Section>
  );
}

const NOW = "2026-12-14T00:00:00.000Z";
export const RECIPE: Recipe = {
  id: "demo-1",
  name: "Honey Garlic Chicken Bowls",
  description: "Sticky chicken over rice with steamed broccoli. Ready in thirty minutes.",
  instructions: null,
  servings: 4,
  prepMinutes: 10,
  cookMinutes: 20,
  complexity: 2,
  kidFriendly: 1,
  cuisine: "asian",
  foodGroups: ["protein", "grains", "vegetables"],
  tags: [],
  source: "manual",
  imageUrl: null,
  createdByMemberId: null,
  createdAt: NOW,
  updatedAt: NOW,
  avgRating: 4.5,
  avoidanceFlags: FLAGS,
};

export function CardsSection() {
  return (
    <Section id="cards" title="Cards" description="White on a darker page, 14px radius. No border, no shadow, no coloured bars.">
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen label="Card" source="components/ui/card.tsx" rule="A titled group of related content. The title is 20px and bold, the largest text on the card. The description is muted.">
          <Card>
            <CardHeader>
              <CardTitle>This week</CardTitle>
              <CardDescription>5 dinners planned, 2 still open.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">Monday to Friday, seven o&apos;clock.</CardContent>
          </Card>
        </Specimen>
        <Specimen
          label="RecipeCard size=default"
          source="components/recipe-card.tsx"
          rule="Keeps the photo slot with a quiet placeholder when there is no photo. No bundled photo is available here, so only that state is shown."
        >
          <RecipeCard recipe={RECIPE} />
        </Specimen>
        <Specimen label="RecipeCard size=compact" source="components/recipe-card.tsx" rule="For planner cells and tight lists. Shows an alert icon when a flag applies.">
          <div className="max-w-xs">
            <RecipeCard recipe={RECIPE} size="compact" />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}
