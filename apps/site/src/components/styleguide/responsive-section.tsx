import { BREAKPOINTS } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RecipeCard } from "@/components/recipe-card";
import { Code, Section, Specimen } from "./specimen";
import { RECIPE } from "./components-sections";

/** A fixed-width frame, scrolling inside the page if the page is narrower than the frame. */
function Frame({ width, children }: { width: number; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <div className="rounded-lg border bg-background p-3" style={{ width }}>
        {children}
      </div>
    </div>
  );
}

const RULES: [string, string][] = [
  ["Card grids", "Recipes: 1 column under 640, 2 from sm (640), 3 from lg (1024). Calendar week: 1, then 2 from sm, 4 from lg, 7 from xl (1280). Planner: 1 column, 4 from md (768), 7 from xl."],
  ["Buttons", "Rows of actions wrap (flex-wrap). Make the main action of a form w-full under sm with sm:w-auto."],
  ["Form controls", "36px high with 14px text for a mouse. On a touch screen, 44px with 16px text, which stops iOS Safari zooming into a focused field, and 56px in kiosk mode. The pointer decides, not the width."],
  ["Calendar and planner", "Week and planner stack into a day list on phones; there is no separate agenda swap. Month keeps seven columns and scrolls sideways inside its own card (min width 640px). Agenda is a view the user picks."],
  ["Navigation", "Left rail from md (768). Below md: a header, four tabs plus More in a bottom bar, which opens a sheet. Kiosk shows its trimmed set as tabs."],
  ["Overflow", "Wide content (tables, the month grid) scrolls inside its own card. The page never scrolls sideways; smoke tests check every route at 375px."],
];

export function ResponsiveSection() {
  return (
    <Section
      id="responsive"
      title="Responsive"
      description="How the app changes from a phone to a wall display. Page layouts follow the viewport breakpoints, not their container."
    >
      <div className="divide-y rounded-lg border bg-card">
        {RULES.map(([name, rule]) => (
          <div key={name} className="grid gap-1 p-3 md:grid-cols-[180px_1fr] md:gap-4">
            <p className="text-sm font-medium">{name}</p>
            <p className="text-sm text-muted-foreground">{rule}</p>
          </div>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        The frames below hold components at a fixed width, which is honest for components that size to their container. They
        don&apos;t apply viewport rules: the breakpoints ({Object.entries(BREAKPOINTS).map(([k, v]) => `${k} ${v}`).join(", ")}) look at the
        window, so to see a page layout change, resize the window or use device tools.
      </p>

      <div className="space-y-6">
        <Specimen label="375px: phone" rule="A recipe card and a form action at phone width. The main action fills the row.">
          <Frame width={375}>
            <div className="space-y-4">
              <RecipeCard recipe={RECIPE} />
              <Input aria-label="Recipe name" defaultValue="Honey Garlic Chicken Bowls" />
              <Button className="w-full">Save recipe</Button>
            </div>
          </Frame>
        </Specimen>
        <Specimen label="768px: tablet" rule="Actions sit in a row beside each other and size to their text.">
          <Frame width={768}>
            <div className="grid grid-cols-2 gap-4">
              <RecipeCard recipe={RECIPE} size="compact" />
              <RecipeCard recipe={RECIPE} size="compact" />
            </div>
            <div className="mt-4 flex gap-3">
              <Button>Save recipe</Button>
              <Button variant="outline">Cancel</Button>
            </div>
          </Frame>
        </Specimen>
      </div>
      <p className="text-sm text-muted-foreground">
        Width helpers: <Code>min-w-0</Code> on flex children so text truncates, <Code>overflow-x-auto</Code> on the card that holds wide data.
      </p>
    </Section>
  );
}
