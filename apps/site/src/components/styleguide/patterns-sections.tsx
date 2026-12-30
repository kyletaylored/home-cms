import { useState } from "react";
import { CalendarX, Check, ChefHat } from "lucide-react";
import { MEMBER_COLORS } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { MemberDot } from "@/components/member-dot";
import { PageHeader } from "@/components/page-header";
import { StarterPackPicker, type PackSelection } from "@/components/starter-pack-picker";
import { EmptyState } from "@/components/empty-state";
import { UserAvatar } from "@/components/user-avatar";
import { Code, Section, Specimen } from "./specimen";

export function PatternsSection() {
  const [packs, setPacks] = useState<PackSelection>({
    "small-treats": ["Pick dessert", "Choose the movie"],
  });
  return (
    <Section id="patterns" title="Patterns" description="Small compositions that repeat across screens.">
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="PageHeader"
          isNew
          source="components/page-header.tsx"
          rule="Every page starts with one. Sentence-case title, one-line description, at most two actions."
          className="md:col-span-2"
        >
          <PageHeader
            className="mb-0"
            title="Dinner planner"
            description="Plan the week, then build the shopping list."
            actions={
              <>
                <Button variant="outline">Copy last week</Button>
                <Button>Add dinner</Button>
              </>
            }
          />
        </Specimen>
        <Specimen
          label="Breadcrumbs"
          isNew
          source="components/breadcrumbs.tsx"
          rule="Any page below a main section passes parent to PageHeader. The arrow returns to where you were; the link goes to the section."
          className="md:col-span-2"
        >
          <PageHeader
            className="mb-0"
            title="Manage chores"
            description="Create chores, set what they pay, and decide who does them."
            parent={{ href: "#patterns", label: "Chores" }}
          />
        </Specimen>
        <Specimen
          label="StarterPackPicker"
          isNew
          source="components/starter-pack-picker.tsx"
          rule="Offer ready-made content as whole packs, one row each. Single items sit behind the row, ticked by default. Never a wall of pills."
          className="md:col-span-2"
        >
          <StarterPackPicker kind="rewards" value={packs} onChange={setPacks} />
        </Specimen>
        <Specimen
          label="EmptyState"
          isNew
          source="components/empty-state.tsx"
          rule="Say what is empty and the next step, in plain words. One action at most."
        >
          <EmptyState
            icon={CalendarX}
            title="No chores due today"
            description="Chores you assign to Kid 1 or Kid 2 show up here."
            action={<Button variant="outline">Add a chore</Button>}
          />
        </Specimen>
        <Specimen
          label="MemberDot"
          isNew
          source="components/member-dot.tsx"
          rule="8px, beside a name. Pass null for meals and unassigned items."
        >
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <span className="flex items-center gap-2"><MemberDot color={MEMBER_COLORS[0]} /> Parent</span>
            <span className="flex items-center gap-2"><MemberDot color={MEMBER_COLORS[4]} /> Kid 1</span>
            <span className="flex items-center gap-2"><MemberDot color={null} /> Dinner</span>
          </div>
        </Specimen>
        <Specimen
          label="Calendar entry"
          source="lib/calendar/item-meta.ts"
          rule="Dot, title, then a muted meta line: kind, a dot, who. Quiet fill and a hairline."
        >
          <div className="flex items-start gap-3 rounded-lg border bg-background p-3">
            <MemberDot color={MEMBER_COLORS[4]} className="mt-1.5" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">Swim lesson</p>
              <p className="text-xs text-muted-foreground">Event · Kid 1</p>
            </div>
            <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">4:30 pm</span>
          </div>
        </Specimen>
        <Specimen
          label="Chore card"
          source="app/(app)/chores"
          rule="At least 56px tall so a child can tap it. The person's dot sits at the end, the check is the action."
        >
          <div className="flex min-h-14 items-center gap-3 rounded-lg border bg-card px-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-input">
              <Check className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">Feed the cat</p>
              <p className="text-xs text-muted-foreground">Kid 2 · 5 points</p>
            </div>
            <MemberDot color={MEMBER_COLORS[1]} className="ml-auto" />
          </div>
        </Specimen>
        <Specimen
          label="UserAvatar"
          source="components/user-avatar.tsx"
          rule="Takes an already resolved src; falls back to initials. Resolve Gravatar on the server."
        >
          <div className="flex flex-wrap items-center gap-3">
            <UserAvatar name="Parent" size="sm" />
            <UserAvatar name="Kid 1" />
            <UserAvatar name="Kid 2" size="lg" />
            <UserAvatar name="Parent Person" size="xl" />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

function Pair({
  title,
  doNode,
  dontNode,
  rule,
}: {
  title: string;
  doNode: React.ReactNode;
  dontNode: React.ReactNode;
  rule: string;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <p className="text-sm font-medium">{title}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs text-muted-foreground">Do</p>
          <div className="rounded-lg border bg-card p-3">{doNode}</div>
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs text-muted-foreground">Don&apos;t</p>
          <div className="rounded-lg border border-destructive/40 bg-card p-3">{dontNode}</div>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{rule}</p>
    </div>
  );
}

export function DoDontSection() {
  return (
    <Section id="do-and-dont" title="Do and don't" description="The four habits this system exists to stop.">
      <div className="space-y-8">
        <Pair
          title="Mark a person with a dot"
          rule="A coloured left bar turns every card into a stripe of colour. A dot and a hairline say the same thing quietly."
          doNode={
            <div className="flex items-center gap-2 rounded-lg border bg-background p-3 text-sm">
              <MemberDot color={MEMBER_COLORS[4]} /> Swim lesson
            </div>
          }
          dontNode={
            <div
              // eslint-disable-next-line no-restricted-syntax -- the don't specimen
              className="rounded-md border-l-4 p-3 text-sm"
              style={{ borderLeftColor: MEMBER_COLORS[4], backgroundColor: `${MEMBER_COLORS[4]}22` }}
            >
              Swim lesson
            </div>
          }
        />
        <Pair
          title="Write labels in sentence case"
          rule="Uppercase tracked labels read as shouting and are harder to scan. Say it the way you would say it."
          doNode={<p className="text-sm text-muted-foreground">Mon 14 / Dinner</p>}
          // eslint-disable-next-line no-restricted-syntax -- the don't specimen
          dontNode={<p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Mon / Dinner</p>}
        />
        <Pair
          title="Use a lucide icon"
          rule="Emoji render differently on every device and fight the palette. Use an icon in the text colour."
          doNode={
            <p className="flex items-center gap-2 text-sm">
              <ChefHat className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} aria-hidden /> Dinner
            </p>
          }
          dontNode={<p className="text-sm">{"\u{1F357}"} Dinner</p>}
        />
        <Pair
          title="Show a count as a plain number"
          rule="A grey pill around a count is chrome with no job. Put the number in muted text."
          doNode={<p className="text-sm">Chores <span className="tabular-nums text-muted-foreground">3</span></p>}
          dontNode={
            <p className="flex items-center gap-2 text-sm">
              Chores <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-700">3</span>
            </p>
          }
        />
      </div>
    </Section>
  );
}

const INDEX: [string, string, string][] = [
  ["Button", "components/ui/button.tsx", "Every action; one default per area; loading prop for in-flight saves"],
  ["Badge", "components/ui/badge.tsx", "Short status labels"],
  ["Card", "components/ui/card.tsx", "A titled group of content"],
  ["Input, Textarea, Select, Checkbox, Switch, Slider", "components/ui/", "Form controls"],
  ["Field", "components/ui/field.tsx", "Label, control, helper, error and counter for one form field"],
  ["Tabs", "components/ui/tabs.tsx", "Switching views of the same data"],
  ["Progress", "components/ui/progress.tsx", "Reporting how far along something is, with the value as text"],
  ["Skeleton", "components/ui/skeleton.tsx", "Holding the shape of content while it loads"],
  ["SearchInput", "components/ui/search-input.tsx", "Finding things in a list already on the page"],
  ["Combobox", "components/ui/combobox.tsx", "Choosing one option from a long or searched list"],
  ["ImageUpload", "components/ui/image-upload.tsx", "Picking a recipe photo or avatar"],
  ["FilterChip, FilterChipGroup", "components/ui/filter-chip.tsx", "Narrowing a list by people or tags"],
  ["AvatarGroup", "components/ui/avatar-group.tsx", "Several people at once, with a +N overflow"],
  ["ListItem", "components/ui/list-item.tsx", "One row in a list, static or interactive"],
  ["Table", "components/ui/table.tsx", "Comparing columns of the same kind of thing"],
  ["Pagination", "components/ui/pagination.tsx", "Moving through a paged API list"],
  ["Alert", "components/ui/alert.tsx", "A message that stays until it's dealt with"],
  ["Toast", "components/ui/toast.tsx + use-toast.ts", "A short confirmation that leaves by itself"],
  ["Dialog, AlertDialog, Sheet", "components/ui/", "Forms and choices; confirming what can't be undone"],
  ["DropdownMenu, ContextMenu", "components/ui/", "Actions on an item"],
  ["Tooltip, Popover", "components/ui/", "A label for an icon button; interactive content on click"],
  ["InfoTooltip", "components/ui/info-tooltip.tsx", "A short explanation beside a field"],
  ["ColorPicker", "components/ui/color-picker.tsx", "Choosing a member colour"],
  ["IconPicker", "components/ui/icon-picker.tsx", "Choosing a member or reward icon"],
  ["MemberDot", "components/member-dot.tsx", "Showing whose something is"],
  ["PageHeader", "components/page-header.tsx", "The top of every page"],
  ["PageBody", "components/page-body.tsx", "The width of a page: wide, reading or form"],
  ["Breadcrumbs", "components/breadcrumbs.tsx", "Back button and parent link on pages below a main section"],
  ["StarterPackPicker, StarterPacksDialog", "components/starter-pack-picker.tsx", "Adding ready-made chores, rewards and lists"],
  ["EmptyState", "components/empty-state.tsx", "Nothing to show: first use, filtered, all done, unavailable, no permission"],
  ["UserAvatar", "components/user-avatar.tsx", "A person's photo or initials"],
  ["RecipeCard", "components/recipe-card.tsx", "A recipe in a grid or planner cell; favourite, selected, incomplete, in the planner, with a menu"],
  ["RecipeCardSkeleton", "components/recipe-card.tsx", "The loading shape of a recipe card"],
  ["RecipePhoto", "components/recipe-photo.tsx", "A recipe photo in a fixed frame, with no-photo and failed-load fallbacks"],
  ["RecipeMeta", "components/recipe-meta.tsx", "Times, servings, rating, complexity, cuisine and who added it"],
  ["RecipeSteps", "components/recipe-steps.tsx", "Numbered recipe instructions"],
  ["RecipeIngredientGroup", "components/recipe-ingredient-group.tsx", "A collapsible ingredient list with a count"],
  ["RecipeIngredientRow", "components/recipe-ingredient-row.tsx", "One ingredient in the recipe form: name, quantity, component"],
  ["BrandMark", "components/brand-mark.tsx", "The logo mark: the rail, the top bar and signed-out cards"],
  ["AppSidebar, AppHeader", "components/app-shell.tsx", "The signed-in frame: left rail and top bar"],
  ["SidebarNavView, BottomNavView", "components/app-nav.tsx", "The rail's link groups; the phone bar with four tabs and More"],
  ["AuthCard", "components/auth-card.tsx", "Sign in, password reset and setup"],
  ["SettingsSection", "components/settings-section.tsx", "One titled card of related settings; tone=\"danger\" for resets"],
  ["ErrorPanel", "components/error-panel.tsx", "RouteError and the not-found page"],
  ["RouteError", "components/route-error.tsx", "Every error.tsx: plain words, the error code and Try again"],
  ["KeepFresh", "components/keep-fresh.tsx", "In the signed-in layout: refreshes a page nobody has touched for a while, so a wall screen stays current"],
  ["WidgetLink", "components/dashboard/widget-link.tsx", "The link at the foot of a dashboard widget"],
  ["PageSkeleton", "components/page-skeleton.tsx", "A page's loading state in loading.tsx"],
  ["ShoppingGroup", "components/shopping-group.tsx", "A group of tall, tickable shopping rows with a picked-up count"],
  ["OwnedRow", "components/owned-row.tsx", "One thing someone has to do or go to, filled with their colour"],
  ["memberFill", "components/member-fill.ts", "The same fill for any other shape"],
  ["DayCard, DayHeader, DayAddButton", "components/day.tsx", "One day of a week; today is the solid card"],
  ["ScrollToToday", "components/scroll-to-today.tsx", "Opens a stacked week at today on a phone"],
  ["OverdueTag", "components/overdue-tag.tsx", "Overdue, in words, an icon and a solid fill"],
  ["PlannerDayColumn, PlannerEntryCard", "components/planner-day.tsx", "One day of the weekly planner, and one planned meal"],
  ["CalendarDayColumn", "components/calendar-day-column.tsx", "One day of the calendar's day and week views"],
  ["SearchResults", "components/search-results.tsx", "Under a search field: count and query, results, no results, loading"],
  ["ChoreCard, ChoreGroupHeader", "components/chore-card.tsx", "One chore as a 96px tap target; a person's group of chores"],
  ["MemberAvatar", "components/member-avatar.tsx", "A member's round marker with their icon or initials"],
  ["MemberBalanceCard", "components/member-balance-card.tsx", "Points and cash, with progress toward the next reward for kids"],
  ["ConfirmDelete", "components/confirm-delete.tsx", "A delete button that confirms in a destructive AlertDialog first"],
  ["ComplexityBadge", "components/complexity-badge.tsx", "How hard a recipe is"],
  ["AvoidanceFlagList", "components/avoidance-flag.tsx", "Who can't or won't eat something"],
];

export function ComponentIndexSection() {
  return (
    <Section id="component-index" title="Component index" description="Reuse these before writing new markup.">
      <div className="divide-y rounded-lg border bg-card">
        {INDEX.map(([name, path, use]) => (
          <div key={name} className="grid gap-1 p-3 md:grid-cols-[1.2fr_1.4fr_1.4fr] md:items-baseline md:gap-4">
            <p className="min-w-0 break-words text-sm font-medium">{name}</p>
            <div className="min-w-0">
              <Code>{path}</Code>
            </div>
            <p className="text-sm text-muted-foreground">{use}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
