"use client";

import { useState } from "react";
import { Recycle, UtensilsCrossed, Plus } from "lucide-react";
import { MEAL_SLOTS, type MealSlot, type MealPlanEntry, type Recipe } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

function EntryCard({ entry }: { entry: MealPlanEntry }) {
  if (entry.entryKind === "recipe" && entry.recipe) {
    return <RecipeCard recipe={entry.recipe} size="compact" />;
  }
  if (entry.entryKind === "leftovers") {
    return (
      <div className="flex min-h-[64px] flex-col justify-center gap-1 rounded-lg border-l-[3px] border-primary bg-[oklch(0.96_0.025_155)] p-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold">
          <Recycle className="h-3.5 w-3.5 text-primary" /> Leftovers
        </span>
        <span className="truncate text-muted-foreground">
          {entry.leftoverSourceRecipeName ?? "Unknown meal"}
        </span>
      </div>
    );
  }
  if (entry.entryKind === "freeform") {
    return (
      <div className="flex min-h-[64px] flex-col justify-center gap-1 rounded-lg border-l-[3px] border-primary bg-[oklch(0.96_0.025_155)] p-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold">
          <UtensilsCrossed className="h-3.5 w-3.5 text-primary" /> {entry.freeformLabel ?? "Meal"}
        </span>
      </div>
    );
  }
  return null;
}

export function PlannerGrid({
  planId,
  entries,
}: {
  planId: string;
  weekStart: string;
  entries: MealPlanEntry[];
}) {
  const refresh = useReliableRefresh(entries);
  const { toast } = useToast();
  const [pickerDay, setPickerDay] = useState<number | null>(null);
  const [pickerSlot, setPickerSlot] = useState<MealSlot>("dinner");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [freeformLabel, setFreeformLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const recipeEntries = entries.filter((e) => e.entryKind === "recipe" && e.recipe);

  async function openPicker(day: number) {
    setPickerDay(day);
    setPickerSlot("dinner");
    setFreeformLabel("");
    if (recipes.length === 0) {
      const res = await fetch("/api/recipes?limit=50");
      const json = await res.json();
      setRecipes(json.data?.items ?? []);
    }
  }

  async function createEntry(body: Record<string, unknown>) {
    if (pickerDay === null) return;
    setSaving(true);
    const res = await fetch(`/api/meal-plans/${planId}/entries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayOfWeek: pickerDay, mealSlot: pickerSlot, ...body }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to add meal to plan", variant: "destructive" });
      return;
    }
    setPickerDay(null);
    refresh();
  }

  async function handleDrop(day: number) {
    if (!draggingId) return;
    const res = await fetch(`/api/meal-plans/${planId}/entries/${draggingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayOfWeek: day }),
    });
    if (!res.ok) {
      toast({ title: "Failed to move meal", variant: "destructive" });
    }
    setDraggingId(null);
    refresh();
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
        {DAY_LABELS.map((label, day) => {
          const dayEntries = entries.filter((e) => e.dayOfWeek === day);
          return (
            <div
              key={day}
              className="flex min-h-[160px] flex-col gap-2 overflow-hidden rounded-[14px] border border-border bg-card p-2.5"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(day)}
            >
              <span className="text-[10px] font-bold uppercase text-muted-foreground">{label}</span>
              {MEAL_SLOTS.map((slot) => {
                const slotEntries = dayEntries.filter((e) => e.mealSlot === slot);
                if (slotEntries.length === 0) return null;
                return (
                  <div key={slot} className="space-y-1">
                    <span className="text-[10px] uppercase text-muted-foreground">
                      {SLOT_LABELS[slot]}
                    </span>
                    {slotEntries.map((entry) => (
                      <div
                        key={entry.id}
                        draggable
                        onDragStart={() => setDraggingId(entry.id)}
                        onDragEnd={() => setDraggingId(null)}
                      >
                        <EntryCard entry={entry} />
                      </div>
                    ))}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => openPicker(day)}
                className="mt-auto flex h-8 items-center justify-center rounded-[7px] border border-dashed border-border text-sm text-muted-foreground hover:bg-secondary"
                aria-label={`Add a meal for ${label}`}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      <Dialog open={pickerDay !== null} onOpenChange={(open) => !open && setPickerDay(null)}>
        <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add a meal</DialogTitle>
          </DialogHeader>
          <label className="block text-sm">
            Meal
            <Select value={pickerSlot} onValueChange={(value) => setPickerSlot(value as MealSlot)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MEAL_SLOTS.map((slot) => (
                  <SelectItem key={slot} value={slot}>
                    {SLOT_LABELS[slot]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <Tabs defaultValue="recipe">
            <TabsList>
              <TabsTrigger value="recipe">Recipe</TabsTrigger>
              <TabsTrigger value="leftovers">Leftovers</TabsTrigger>
              <TabsTrigger value="other">Other</TabsTrigger>
            </TabsList>

            <TabsContent value="recipe">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {recipes.map((recipe) => (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() => createEntry({ entryKind: "recipe", recipeId: recipe.id })}
                    className="text-left"
                    disabled={saving}
                  >
                    <RecipeCard recipe={recipe} />
                  </button>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="leftovers">
              {recipeEntries.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No recipe-based meals planned yet this week to reuse as leftovers.
                </p>
              ) : (
                <ul className="space-y-1">
                  {recipeEntries.map((source) => (
                    <li key={source.id}>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          createEntry({ entryKind: "leftovers", leftoverSourceEntryId: source.id })
                        }
                        className="flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-accent"
                      >
                        <span>{source.recipe?.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {DAY_LABELS[source.dayOfWeek]} · {SLOT_LABELS[source.mealSlot]}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="other">
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Packed lunch, Eating out, School lunch"
                  value={freeformLabel}
                  onChange={(e) => setFreeformLabel(e.target.value)}
                />
              </div>
              <DialogFooter className="mt-3">
                <Button
                  onClick={() => createEntry({ entryKind: "freeform", freeformLabel })}
                  disabled={saving || !freeformLabel.trim()}
                >
                  {saving ? "Adding..." : "Add"}
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}
