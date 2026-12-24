import { MoreHorizontal, Plus, Recycle, UtensilsCrossed } from "lucide-react";
import { MEAL_SLOTS, type MealSlot, type MealPlanEntry } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { cn } from "@/lib/utils";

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

/** One planned meal: a recipe card, a leftovers note or a free-text meal. */
export function PlannerEntryCard({ entry }: { entry: MealPlanEntry }) {
  if (entry.entryKind === "recipe" && entry.recipe) {
    return <RecipeCard recipe={entry.recipe} size="compact" />;
  }
  if (entry.entryKind === "leftovers") {
    return (
      <div className="flex min-h-16 flex-col justify-center gap-1 rounded-lg border border-border bg-card p-2 text-xs">
        <span className="flex items-center gap-2 font-medium">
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
      <div className="flex min-h-16 flex-col justify-center gap-1 rounded-lg border border-border bg-card p-2 text-xs">
        <span className="flex items-center gap-2 font-medium">
          <UtensilsCrossed className="h-4 w-4 text-muted-foreground" /> {entry.freeformLabel ?? "Meal"}
        </span>
      </div>
    );
  }
  return null;
}

/**
 * One day of the weekly planner: weekday and date, the day's meals grouped by slot, and an add button.
 * Today gets the accent outline and accent text. The caller supplies the drag and drop handlers, and `onEditEntry`
 * for the button beside each meal: dragging is a mouse shortcut, so moving a meal must also work by tapping.
 */
export function PlannerDayColumn({
  label,
  dayNumber,
  isToday,
  entries,
  onAdd,
  onDrop,
  onEditEntry,
  onEntryDragStart,
  onEntryDragEnd,
}: {
  label: string;
  dayNumber: number;
  isToday: boolean;
  entries: MealPlanEntry[];
  onAdd?: () => void;
  onDrop?: () => void;
  onEditEntry?: (entry: MealPlanEntry) => void;
  onEntryDragStart?: (entryId: string) => void;
  onEntryDragEnd?: () => void;
}) {
  return (
    <div
      className={cn(
        "flex min-h-40 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3",
        isToday ? "border-primary" : "border-border",
      )}
      onDragOver={onDrop ? (e) => e.preventDefault() : undefined}
      onDrop={onDrop}
    >
      <span className="flex items-baseline gap-2 text-sm">
        <span className={isToday ? "font-medium text-primary-text" : "font-medium"}>{label}</span>
        <span className={cn("tabular-nums", isToday ? "text-primary-text" : "text-muted-foreground")}>{dayNumber}</span>
        {isToday && <span className="sr-only">, today</span>}
      </span>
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
                  <span className="text-xs text-muted-foreground">{i === 0 ? SLOT_LABELS[slot] : ""}</span>
                  {onEditEntry && (
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      aria-label={`Move or remove ${entryName(entry)}`}
                      className="-mr-1 flex h-7 min-h-(--touch-target) w-7 min-w-(--touch-target) items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      <button
        type="button"
        onClick={onAdd}
        className="mt-auto flex h-11 min-h-(--touch-target) items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Add a meal for ${label}`}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
