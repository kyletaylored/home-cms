import { useState } from "react";
import { MEMBER_COLORS, type MealPlanEntry, type ShoppingItem, type UnifiedCalendarItem } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { ShoppingGroup } from "@/components/shopping-group";
import { PlannerDayColumn } from "@/components/planner-day";
import { CalendarDayColumn, type CalendarColumnMember } from "@/components/calendar-day-column";
import { SearchResults } from "@/components/search-results";
import { Section, Specimen } from "./specimen";
import { ScreenShots } from "./screen-shots";

const PHONE = "max-w-[375px]";

const ITEMS: ShoppingItem[] = [
  { name: "Chicken thighs", quantity: "1.5 lb", category: "meat", ambiguous: false, sourceRecipes: [] },
  { name: "Lemons", quantity: "3", category: "produce", ambiguous: false, sourceRecipes: [] },
  { name: "Spinach", quantity: "1 bag and 2 cups", category: "produce", ambiguous: true, sourceRecipes: [] },
];

function CheckableGroup({ items, initial = {} }: { items: ShoppingItem[]; initial?: Record<string, boolean> }) {
  const [checked, setChecked] = useState<Record<string, boolean>>(initial);
  return (
    <ShoppingGroup
      title="Need to buy"
      help="Fresh things this week's meals need."
      items={items}
      checked={checked}
      onToggle={(name) => setChecked((c) => ({ ...c, [name]: !c[name] }))}
    />
  );
}

export function ShoppingListSection() {
  return (
    <Section
      id="shopping-list"
      title="Shopping list"
      description="The week's groceries from the meal plan: tall rows to tick off at the store, in two groups."
    >
      <ScreenShots screen="shopping" title="Shopping list" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Specimen
          label="Shopping group"
          source="components/shopping-group.tsx"
          rule="Rows are at least 56px tall and the whole row is the tap target. Select one to check it off."
        >
          <CheckableGroup items={ITEMS} />
        </Specimen>
        <Specimen
          label="Checked"
          source="components/shopping-group.tsx"
          rule="Picked up means a filled box and struck-through text. The count in the header says how many."
        >
          <CheckableGroup items={ITEMS} initial={{ "Chicken thighs": true, Lemons: true }} />
        </Specimen>
        <Specimen
          label="Empty group"
          source="components/shopping-group.tsx"
          rule="A group with nothing in it says so in one plain line, and keeps its header."
        >
          <CheckableGroup items={[]} />
        </Specimen>
        <Specimen
          label="Phone"
          source="components/shopping-group.tsx"
          rule="One column at 375px. The row text wraps and the check amount badge stays on the row."
        >
          <div className={PHONE}>
            <CheckableGroup items={ITEMS} />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

const MEMBERS: Record<string, CalendarColumnMember> = {
  kid1: { id: "kid1", name: "Kid 1", avatarColor: MEMBER_COLORS[4] },
  parent: { id: "parent", name: "Parent 1", avatarColor: MEMBER_COLORS[1] },
};

const DAY_ITEMS: UnifiedCalendarItem[] = [
  { kind: "event", id: "e1", title: "Swim lesson", date: "2026-06-17", allDay: false, memberId: "kid1" },
  { kind: "meal", id: "m1", title: "Lemon chicken", date: "2026-06-17", mealSlot: "dinner", recipeId: null, entryKind: "recipe" },
  { kind: "task", id: "t1", title: "Return library books", date: "2026-06-17", completed: true, memberId: "parent" },
];

const entry = (over: Partial<MealPlanEntry>): MealPlanEntry => ({
  id: "x",
  planId: "p",
  recipeId: null,
  dayOfWeek: 2,
  mealSlot: "dinner",
  entryKind: "freeform",
  leftoverSourceEntryId: null,
  freeformLabel: null,
  complexityOverride: null,
  gcalEventId: null,
  ...over,
});

const PLAN_ENTRIES: MealPlanEntry[] = [
  entry({ id: "a", mealSlot: "lunch", freeformLabel: "Packed lunch" }),
  entry({ id: "b", mealSlot: "dinner", entryKind: "leftovers", leftoverSourceRecipeName: "Lemon chicken" }),
];

export function CalendarAndPlannerSection() {
  return (
    <Section
      id="calendar-and-planner"
      title="Calendar and planner"
      description="Recipes, events, tasks and chores laid out by day. A fill is the person; the solid column is today."
    >
      <ScreenShots screen="calendar" title="Calendar" />
      <ScreenShots screen="planner" title="Weekly planner" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Specimen
          label="Calendar day column"
          source="components/calendar-day-column.tsx"
          rule="Each chip is filled with its owner's colour, and says their name. Meals are plain. Done items are struck through."
        >
          <CalendarDayColumn date="2026-06-17" today="2026-06-16" items={DAY_ITEMS} membersById={MEMBERS} onSelectEvent={() => {}} onAddEvent={() => {}} />
        </Specimen>
        <Specimen
          label="Today"
          source="components/calendar-day-column.tsx"
          rule="Today is a solid column with the word Today. Nothing else on the page is that large and that strong."
        >
          <CalendarDayColumn date="2026-06-16" today="2026-06-16" items={DAY_ITEMS.slice(0, 1).map((i) => ({ ...i, date: "2026-06-16" }))} membersById={MEMBERS} onAddEvent={() => {}} />
        </Specimen>
        <Specimen
          label="Empty day"
          source="components/calendar-day-column.tsx"
          rule="A quiet day says No events. The button stays so the next step is one tap."
        >
          <CalendarDayColumn date="2026-06-18" today="2026-06-16" items={[]} membersById={MEMBERS} onAddEvent={() => {}} />
        </Specimen>
        <Specimen
          label="Planner day"
          source="components/planner-day.tsx"
          rule="Meals sit under their slot name. Recipes, leftovers and free text share one card size. The button beside each meal moves or removes it by tap."
        >
          <PlannerDayColumn label="Wed" dayNumber={17} state="upcoming" entries={PLAN_ENTRIES} onEditEntry={() => {}} />
        </Specimen>
        <Specimen
          label="Planner today and empty"
          source="components/planner-day.tsx"
          rule="The same solid column as in the calendar. An empty day says so in words."
        >
          <PlannerDayColumn label="Tue" dayNumber={16} state="today" entries={[]} />
        </Specimen>
        <Specimen
          label="Phone"
          source="components/planner-day.tsx"
          rule="Below 768px the seven columns stack into one list, a day per card, full width, and the page opens at today. A tablet shows four per row."
        >
          <div className={`${PHONE} space-y-3`}>
            <PlannerDayColumn label="Tue" dayNumber={16} state="today" entries={PLAN_ENTRIES.slice(0, 1)} onEditEntry={() => {}} />
            <PlannerDayColumn label="Wed" dayNumber={17} state="upcoming" entries={PLAN_ENTRIES} onEditEntry={() => {}} />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

function SearchDemo() {
  const [q, setQ] = useState("lemon");
  return (
    <div className="space-y-3">
      <SearchInput value={q} onValueChange={setQ} aria-label="Search recipes" placeholder="Search recipes" />
      <SearchResults query={q} count={q.trim() ? 2 : 0} noun="recipe" clearAction={<Button variant="outline" onClick={() => setQ("")}>Clear search</Button>}>
        <ul className="divide-y rounded-lg border bg-card text-sm">
          <li className="px-3 py-3">Lemon chicken</li>
          <li className="px-3 py-3">Lemon rice soup</li>
        </ul>
      </SearchResults>
    </div>
  );
}

export function SearchResultsSection() {
  return (
    <Section
      id="search-results"
      title="Search results"
      description="There is no search page. The recipe list searches in place, and the ingredient picker searches as you type."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Specimen
          label="Live search"
          source="components/search-results.tsx"
          rule="Type to see results, then clear the box to see the empty state. The query is echoed back with the count."
        >
          <SearchDemo />
        </Specimen>
        <Specimen
          label="No results"
          source="components/search-results.tsx"
          rule="Name what was searched for, give one hint and one way out. Never a blank page."
        >
          <SearchResults query="zzz" count={0} noun="recipe" clearAction={<Button variant="outline">Clear search</Button>} />
        </Specimen>
        <Specimen
          label="Loading"
          source="components/search-results.tsx"
          rule="Skeleton rows hold the layout, and a status line says Searching so it is not silent."
        >
          <SearchResults query="lemon" count={0} noun="recipe" loading />
        </Specimen>
        <Specimen
          label="Ingredient picker"
          source="components/ingredient-autocomplete.tsx"
          rule="Search as you type after 300ms. Its list says Searching and No matches in the same plain words."
        >
          <p className="text-sm text-muted-foreground">A popover list under the field, so it lives in the recipe form, not here.</p>
        </Specimen>
      </div>
    </Section>
  );
}
