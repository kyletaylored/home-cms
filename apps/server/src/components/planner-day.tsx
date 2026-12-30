import { MoreHorizontal, Recycle, UtensilsCrossed } from "lucide-react";
import { MEAL_SLOTS, type MealSlot, type MealPlanEntry } from "@home-cms/shared";
import { DayAddButton, DayCard, DayHeader, type DayState } from "@/components/day";
import { RecipeCard } from "@/components/recipe-card";

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

/** What a planned meal is called: the recipe's name, "Leftovers", or the text someone typed. */
export function entryName(entry: MealPlanEntry): string {
  if (entry.entryKind === "recipe") return entry.recipe?.name ?? "Meal";
  if (entry.entryKind === "leftovers") return "Leftovers";
  return entry.freeformLabel ?? "Meal";
}

const ENTRY =
  "flex min-h-16 flex-col justify-center gap-1 rounded-md bg-background p-2 text-xs text-foreground group-data-[day=today]/day:bg-card";

/** One planned meal: a recipe card, a leftovers note or a free-text meal. */
export function PlannerEntryCard({ entry }: { entry: MealPlanEntry }) {
  if (entry.entryKind === "recipe" && entry.recipe) {
    return <RecipeCard recipe={entry.recipe} size="compact" />;
  }
  if (entry.entryKind === "leftovers") {
    return (
      <div className={ENTRY}>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Recycle className="h-4 w-4 text-muted-foreground" /> Leftovers
        </span>
        <span className="line-clamp-2 text-muted-foreground">
          {entry.leftoverSourceRecipeName ?? "Unknown meal"}
        </span>
      </div>
    );
  }
  if (entry.entryKind === "freeform") {
    return (
      <div className={ENTRY}>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <UtensilsCrossed className="h-4 w-4 text-muted-foreground" /> {entry.freeformLabel ?? "Meal"}
        </span>
      </div>
    );
  }
  return null;
}

/**
 * One day of the weekly planner: weekday and date, the day's meals grouped by slot, and an add button.
 * Today is the solid accent card. The caller supplies the drag and drop handlers, and `onEditEntry`
 * for the button beside each meal: dragging is a mouse shortcut, so moving a meal must also work by tapping.
 */
export function PlannerDayColumn({
  label,
  dayNumber,
  state,
  entries,
  onAdd,
  onDrop,
  onEditEntry,
  onEntryDragStart,
  onEntryDragEnd,
}: {
  label: string;
  dayNumber: number;
  state: DayState;
  entries: MealPlanEntry[];
  onAdd?: () => void;
  onDrop?: () => void;
  onEditEntry?: (entry: MealPlanEntry) => void;
  onEntryDragStart?: (entryId: string) => void;
  onEntryDragEnd?: () => void;
}) {
  return (
    <DayCard
      state={state}
      className="min-h-40"
      onDragOver={onDrop ? (e) => e.preventDefault() : undefined}
      onDrop={onDrop}
    >
      <DayHeader weekday={label} dayNumber={dayNumber} state={state} />
      {entries.length === 0 && <p className="text-sm text-muted-foreground group-data-[day=today]/day:text-inherit">Nothing planned</p>}
      {MEAL_SLOTS.map((slot) => {
        const slotEntries = entries.filter((e) => e.mealSlot === slot);
        if (slotEntries.length === 0) return null;
        return (
          <div key={slot} className="space-y-2">
            {slotEntries.map((entry, i) => (
              <div
                key={entry.id}
                draggable={!!onEntryDragStart}
                onDragStart={() => onEntryDragStart?.(entry.id)}
                onDragEnd={onEntryDragEnd}
              >
                <div className="flex min-h-7 items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground group-data-[day=today]/day:text-inherit">{i === 0 ? SLOT_LABELS[slot] : ""}</span>
                  {onEditEntry && (
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      aria-label={`Move or remove ${entryName(entry)}`}
                      className="-mr-1 flex h-7 min-h-(--touch-target) w-7 min-w-(--touch-target) items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[day=today]/day:text-inherit group-data-[day=today]/day:hover:text-foreground group-data-[day=today]/day:focus-visible:ring-primary-strong-foreground"
                    >
                      <MoreHorizontal className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
                <PlannerEntryCard entry={entry} />
              </div>
            ))}
          </div>
        );
      })}
      <DayAddButton onClick={onAdd} aria-label={`Add a meal for ${label}`}>
        Add a meal
      </DayAddButton>
    </DayCard>
  );
}
