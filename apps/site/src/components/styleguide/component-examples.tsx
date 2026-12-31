// The code shown for each component on the design system page, under the id it has in component-guide.ts.
// Nothing imports this file when the site runs: integrations/component-docs.mjs reads its text. It is real code only so
// that the type check fails when a component changes and its example doesn't.
import { Inbox, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { AvoidanceFlag, MealPlanEntry, Recipe, ShoppingItem, UnifiedCalendarItem } from "@home-cms/shared";
import { AppHeader, AppSidebar } from "@/components/app-shell";
import { BottomNavView, SidebarNavView } from "@/components/app-nav";
import { AuthCard } from "@/components/auth-card";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { BrandMark } from "@/components/brand-mark";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CalendarDayColumn } from "@/components/calendar-day-column";
import { ChoreCard, ChoreGroupHeader } from "@/components/chore-card";
import { ComplexityBadge } from "@/components/complexity-badge";
import { ConfirmDelete } from "@/components/confirm-delete";
import { WidgetLink } from "@/components/dashboard/widget-link";
import { DayAddButton, DayCard, DayHeader } from "@/components/day";
import { EmptyState } from "@/components/empty-state";
import { ErrorPanel } from "@/components/error-panel";
import { KeepFresh } from "@/components/keep-fresh";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberBalanceCard } from "@/components/member-balance-card";
import { MemberDot } from "@/components/member-dot";
import { memberFill } from "@/components/member-fill";
import { OverdueTag } from "@/components/overdue-tag";
import { OwnedRow } from "@/components/owned-row";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { PlannerDayColumn } from "@/components/planner-day";
import { RecipeCard, RecipeCardSkeleton } from "@/components/recipe-card";
import { RecipeIngredientGroup } from "@/components/recipe-ingredient-group";
import { RecipeIngredientRow } from "@/components/recipe-ingredient-row";
import { RecipeMeta } from "@/components/recipe-meta";
import { RecipePhoto } from "@/components/recipe-photo";
import { RecipeSteps } from "@/components/recipe-steps";
import { RouteError } from "@/components/route-error";
import { ScrollToToday } from "@/components/scroll-to-today";
import { SearchResults } from "@/components/search-results";
import { SettingsSection } from "@/components/settings-section";
import { ShoppingGroup } from "@/components/shopping-group";
import { StarterPackPicker, type PackSelection } from "@/components/starter-pack-picker";
import { StarterPacksDialog } from "@/components/starter-packs-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { Alert } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AvatarGroup } from "@/components/ui/avatar-group";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ColorPicker } from "@/components/ui/color-picker";
import { Combobox } from "@/components/ui/combobox";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { FilterChip, FilterChipGroup } from "@/components/ui/filter-chip";
import { IconPicker } from "@/components/ui/icon-picker";
import { ImageUpload } from "@/components/ui/image-upload";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListItem } from "@/components/ui/list-item";
import { Pagination } from "@/components/ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toast, ToastClose, ToastDescription, ToastTitle } from "@/components/ui/toast";
import { Toaster } from "@/components/ui/toaster";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/use-toast";
import type { BuiltComponentId } from "./component-guide";

// What a screen would already have.
declare const kid: { id: string; name: string; avatarColor: string | null; icon: string | null };
declare const recipe: Recipe;
declare const flags: AvoidanceFlag[];
declare const shoppingItems: ShoppingItem[];
declare const entries: MealPlanEntry[];
declare const items: UnifiedCalendarItem[];
declare const error: Error & { digest?: string };
declare const done: boolean;
declare function save(): void;
declare function remove(): void;
declare function reset(): void;

// The page's own state: `const [name, setName] = useState("")` in the real thing.
declare const [name, setName]: [string, (v: string) => void];
declare const [on, setOn]: [boolean, (v: boolean) => void];
declare const [page, setPage]: [number, (v: number) => void];
declare const [cuisine, setCuisine]: [string | null, (v: string | null) => void];
declare const [photo, setPhoto]: [string | null, (v: string | null) => void];
declare const [packs, setPacks]: [PackSelection, (v: PackSelection) => void];
declare const [picked, setPicked]: [Record<string, boolean>, (v: Record<string, boolean>) => void];
declare function upload(file: File): void;

export const EXAMPLES: Record<BuiltComponentId, () => React.ReactNode> = {
  button: () => (
    <Button size="lg" onClick={save}>
      Add dinner
    </Button>
  ),
  badge: () => <Badge variant="outline">Dinner</Badge>,
  card: () => (
    <Card>
      <CardHeader>
        <CardTitle>This week</CardTitle>
        <CardDescription>5 dinners planned, 2 still open.</CardDescription>
      </CardHeader>
      <CardContent>…</CardContent>
    </Card>
  ),
  field: () => (
    <Field label="Recipe name" helper="What the family calls it" required>
      {(control) => <Input {...control} value={name} onChange={(e) => setName(e.target.value)} />}
    </Field>
  ),
  input: () => (
    <Field label="Due date">
      {(control) => <Input {...control} type="date" value={name} onChange={(e) => setName(e.target.value)} />}
    </Field>
  ),
  textarea: () => (
    <Field label="Notes" maxLength={500} value={name}>
      {(control) => <Textarea {...control} value={name} onChange={(e) => setName(e.target.value)} />}
    </Field>
  ),
  label: () => <Label htmlFor="points">Points</Label>,
  select: () => (
    <Select value={name} onValueChange={setName}>
      <SelectTrigger aria-label="Meal">
        <SelectValue placeholder="Choose a meal" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="lunch">Lunch</SelectItem>
        <SelectItem value="dinner">Dinner</SelectItem>
      </SelectContent>
    </Select>
  ),
  checkbox: () => (
    <div className="flex items-center gap-2">
      <Checkbox id="optional" checked={on} onCheckedChange={(checked) => setOn(checked === true)} />
      <Label htmlFor="optional">Optional ingredient</Label>
    </div>
  ),
  switch: () => (
    <div className="flex items-center gap-2">
      <Switch id="weekly" checked={on} onCheckedChange={setOn} />
      <Label htmlFor="weekly">Repeat every week</Label>
    </div>
  ),
  slider: () => (
    <Slider aria-label="Servings" min={1} max={12} value={[page]} onValueChange={([value]) => setPage(value ?? 1)} />
  ),
  tabs: () => (
    <Tabs defaultValue="week">
      <TabsList aria-label="Calendar view">
        <TabsTrigger value="week">Week</TabsTrigger>
        <TabsTrigger value="month">Month</TabsTrigger>
      </TabsList>
      <TabsContent value="week">…</TabsContent>
      <TabsContent value="month">…</TabsContent>
    </Tabs>
  ),
  "search-input": () => <SearchInput aria-label="Search recipes" value={name} onValueChange={setName} />,
  combobox: () => (
    <Field label="Cuisine">
      {(control) => (
        <Combobox
          {...control}
          options={[
            { value: "italian", label: "Italian" },
            { value: "mexican", label: "Mexican" },
          ]}
          value={cuisine}
          onValueChange={setCuisine}
        />
      )}
    </Field>
  ),
  "image-upload": () => (
    <ImageUpload label="Recipe photo" value={photo} onSelect={upload} onRemove={() => setPhoto(null)} />
  ),
  command: () => (
    <Command label="Find an ingredient">
      <CommandInput placeholder="Find an ingredient" />
      <CommandList>
        <CommandEmpty>No matches</CommandEmpty>
        <CommandItem onSelect={save}>Honey</CommandItem>
      </CommandList>
    </Command>
  ),
  "filter-chip": () => (
    <FilterChipGroup label="Filter by person" activeCount={on ? 1 : 0} onClear={() => setOn(false)}>
      <FilterChip pressed={on} onPressedChange={setOn} memberColor={kid.avatarColor}>
        {kid.name}
      </FilterChip>
    </FilterChipGroup>
  ),
  "color-picker": () => <ColorPicker value={name} onChange={setName} />,
  "icon-picker": () => <IconPicker value={name} onChange={setName} />,
  avatar: () => <UserAvatar name={kid.name} color={kid.avatarColor} />,
  "avatar-base": () => (
    <Avatar>
      <AvatarImage src="/photo.jpg" alt="Parent" />
      <AvatarFallback>P</AvatarFallback>
    </Avatar>
  ),
  "avatar-group": () => (
    <AvatarGroup
      members={[
        { name: "Parent", color: null },
        { name: "Kid 1", color: null },
      ]}
    />
  ),
  "list-item": () => <ListItem title="Beach house" description="4 lists" href="/lists/beach" trailing="Aug 3" />,
  table: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Member</TableHead>
          <TableHead numeric>Points</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Kid 1</TableCell>
          <TableCell numeric>120</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
  pagination: () => <Pagination page={page} pages={8} onPageChange={setPage} />,
  progress: () => <Progress value={60} label="Next reward" valueText="60 of 100 points" />,
  skeleton: () => <Skeleton className="h-6 w-40" />,
  alert: () => (
    <Alert
      variant="error"
      title="Couldn't load the calendar"
      action={
        <Button variant="outline" onClick={reset}>
          Try again
        </Button>
      }
    >
      Check that the server is running.
    </Alert>
  ),
  toast: () => {
    const { toast } = useToast();
    return <Button onClick={() => toast({ title: "Chore deleted", variant: "success" })}>Delete chore</Button>;
  },
  "toast-view": () => (
    <Toast variant="success">
      <ToastTitle>Saved</ToastTitle>
      <ToastDescription>Dinner is on the plan.</ToastDescription>
      <ToastClose />
    </Toast>
  ),
  toaster: () => <Toaster />,
  "empty-state": () => (
    <EmptyState
      variant="first-use"
      icon={Inbox}
      title="No chores yet"
      description="Add the first one and choose who does it."
      action={<Button>Add a chore</Button>}
    />
  ),
  dialog: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Add event</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add event</DialogTitle>
          <DialogDescription>It shows on everyone&apos;s calendar.</DialogDescription>
        </DialogHeader>
        …
      </DialogContent>
    </Dialog>
  ),
  "alert-dialog": () => (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline">Reset points</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset everyone&apos;s points?</AlertDialogTitle>
          <AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={reset}>Reset points</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
  sheet: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">More</Button>
      </SheetTrigger>
      <SheetContent side="bottom">
        <SheetHeader>
          <SheetTitle>More</SheetTitle>
          <SheetDescription>Every other page.</SheetDescription>
        </SheetHeader>
        …
      </SheetContent>
    </Sheet>
  ),
  "confirm-delete": () => (
    <ConfirmDelete
      name="Feed the cat"
      title="Delete this chore?"
      description="Its history goes too. This can't be undone."
      actionLabel="Delete chore"
      onConfirm={remove}
    />
  ),
  "dropdown-menu": () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Actions for Chili">
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={save}>
          <Pencil aria-hidden /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={remove}>
          <Trash2 aria-hidden /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  "context-menu": () => (
    <ContextMenu>
      <ContextMenuTrigger>
        <RecipeCard recipe={recipe} />
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={save}>Add to planner</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  ),
  tooltip: () => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Edit">
          <Pencil aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Edit</TooltipContent>
    </Tooltip>
  ),
  popover: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Filter</Button>
      </PopoverTrigger>
      <PopoverContent>…</PopoverContent>
    </Popover>
  ),
  "info-tooltip": () => <InfoTooltip>Points a child earns each time.</InfoTooltip>,
  "page-header": () => (
    <PageHeader title="Chores" description="Who does what today." actions={<Button size="lg">Add chore</Button>} />
  ),
  "page-body": () => (
    <PageBody width="reading">
      <PageHeader title="Lists" />
    </PageBody>
  ),
  breadcrumbs: () => <Breadcrumbs parent={{ href: "/recipes", label: "Recipes" }} current={recipe.name} />,
  "owned-row": () => (
    <OwnedRow
      owner={{ name: kid.name, avatarColor: kid.avatarColor }}
      title="Pack gym bag"
      meta="Today"
      done={done}
      htmlFor="task-1"
      trailing={<Checkbox id="task-1" size="lg" checked={done} onCheckedChange={save} />}
    />
  ),
  "member-fill": () => {
    const fill = memberFill(kid.avatarColor);
    return (
      <div className={`rounded-md p-3 ${fill.className}`} style={fill.style}>
        {kid.name}: swim lesson, 4:30 pm
      </div>
    );
  },
  "member-dot": () => <MemberDot color={kid.avatarColor} />,
  "member-avatar": () => <MemberAvatar name={kid.name} avatarColor={kid.avatarColor} icon={kid.icon} />,
  "member-balance-card": () => (
    <MemberBalanceCard name={kid.name} isKid avatarColor={kid.avatarColor} points={120} cash="$4.50" nextRewardCost={200} />
  ),
  day: () => (
    <DayCard state="today">
      <DayHeader weekday="Thu" dayNumber={31} state="today" />
      <DayAddButton aria-label="Add a meal for Thursday" onClick={save} />
    </DayCard>
  ),
  "scroll-to-today": () => <ScrollToToday />,
  "overdue-tag": () => <OverdueTag />,
  "chore-card": () => (
    <>
      <ChoreGroupHeader title={kid.name} count={3} avatarColor={kid.avatarColor} />
      <ChoreCard name="Feed the cat" icon="🐈" reward="5 points" color={kid.avatarColor} done={done} onTap={save} />
    </>
  ),
  "recipe-card": () => <RecipeCard recipe={recipe} avoidanceFlags={flags} favorite />,
  "recipe-card-skeleton": () => <RecipeCardSkeleton />,
  "recipe-photo": () => <RecipePhoto src={recipe.imageUrl} alt={recipe.name} variant="hero" />,
  "recipe-meta": () => (
    <RecipeMeta
      prepMinutes={10}
      cookMinutes={20}
      servings={4}
      avgRating={4.5}
      ratingCount={6}
      complexity={2}
      cuisine="asian"
      addedBy="Parent"
    />
  ),
  "recipe-steps": () => <RecipeSteps steps={["Boil the pasta.", "Stir in the sauce."]} />,
  "recipe-ingredient-group": () => (
    <RecipeIngredientGroup title="Sauce" items={[{ id: "1", name: "Honey", quantity: "3 tbsp", optional: false }]} defaultOpen />
  ),
  "recipe-ingredient-row": () => (
    <RecipeIngredientRow
      name="Honey"
      quantity={name}
      componentIndex={null}
      componentOptions={["Sauce", "Bowl"]}
      onQuantityChange={setName}
      onComponentChange={(index) => setPage(index ?? 0)}
    />
  ),
  "complexity-badge": () => <ComplexityBadge complexity={2} />,
  "avoidance-flag-list": () => <AvoidanceFlagList flags={flags} />,
  "shopping-group": () => (
    <ShoppingGroup
      title="Produce"
      items={shoppingItems}
      checked={picked}
      onToggle={(item) => setPicked({ ...picked, [item]: !picked[item] })}
    />
  ),
  "planner-day": () => <PlannerDayColumn label="Thu" dayNumber={31} state="today" entries={entries} onAdd={save} />,
  "calendar-day-column": () => (
    <CalendarDayColumn date="2026-12-31" today="2026-12-31" items={items} membersById={{ [kid.id]: kid }} onAddEvent={save} />
  ),
  "search-results": () => (
    <SearchResults query={name} count={1} noun="recipe">
      <RecipeCard recipe={recipe} />
    </SearchResults>
  ),
  "starter-pack-picker": () => <StarterPackPicker kind="chores" value={packs} onChange={setPacks} />,
  "starter-packs-dialog": () => <StarterPacksDialog kind="chores" existingNames={["Feed the cat"]} />,
  "app-shell": () => (
    <>
      <AppSidebar>
        <SidebarNavView pathname="/chores" />
      </AppSidebar>
      <AppHeader householdName="Home" userName="Parent" />
    </>
  ),
  "app-nav": () => <BottomNavView pathname="/chores" />,
  "brand-mark": () => <BrandMark onStrong />,
  "auth-card": () => <AuthCard title="Sign in">…</AuthCard>,
  "settings-section": () => (
    <SettingsSection id="units" title="Units" description="Used in every recipe.">
      …
    </SettingsSection>
  ),
  "error-panel": () => <ErrorPanel title="Page not found" actions={<Button>Go to Home</Button>} />,
  "route-error": () => <RouteError error={error} reset={reset} title="Couldn't load your recipes" />,
  "keep-fresh": () => <KeepFresh />,
  "widget-link": () => <WidgetLink href="/chores">All chores</WidgetLink>,
  "page-skeleton": () => <PageSkeleton blocks={3} />,
};
