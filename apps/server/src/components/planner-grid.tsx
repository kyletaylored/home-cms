"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { MEAL_SLOTS, type MealSlot, type MealPlanEntry, type Recipe } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { dayState, weekColumns } from "@/components/day";
import { ScrollToToday } from "@/components/scroll-to-today";
import { PlannerDayColumn, SLOT_LABELS, entryName } from "@/components/planner-day";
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
import { ConfirmDelete } from "@/components/confirm-delete";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function dayNumber(weekStart: string, day: number): number {
  const [y, m, d] = weekStart.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + day)).getUTCDate();
}

function isoDayOffset(weekStart: string, day: number): string {
  const [y, m, d] = weekStart.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + day)).toISOString().slice(0, 10);
}

export function PlannerGrid({
  planId,
  weekStart,
  today,
  entries,
}: {
  planId: string;
  weekStart: string;
  /** The household's today (YYYY-MM-DD), resolved on the server so markup matches and the timezone is the household's. */
  today: string;
  entries: MealPlanEntry[];
}) {
  const refresh = useReliableRefresh(entries);
  const { toast } = useToast();
  const [pickerDay, setPickerDay] = useState<number | null>(null);
  const [pickerSlot, setPickerSlot] = useState<MealSlot>("dinner");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [freeformLabel, setFreeformLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<MealPlanEntry | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const recipeEntries = entries.filter((e) => e.entryKind === "recipe" && e.recipe);
  const states = DAY_LABELS.map((_, day) => dayState(isoDayOffset(weekStart, day), today));
  const editingName = editing ? entryName(editing) : "meal";
  const linkedLeftovers = editing
    ? entries.filter((e) => e.entryKind === "leftovers" && e.leftoverSourceEntryId === editing.id)
    : [];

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

  async function moveEntry(entryId: string, day: number): Promise<boolean> {
    const res = await fetch(`/api/meal-plans/${planId}/entries/${entryId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayOfWeek: day }),
    }).catch(() => null);
    if (!res?.ok) toast({ title: "Failed to move meal", variant: "destructive" });
    refresh();
    return !!res?.ok;
  }

  async function handleDrop(day: number) {
    if (!draggingId) return;
    await moveEntry(draggingId, day);
    setDraggingId(null);
  }

  async function handleMove(day: number) {
    if (!editing) return;
    setSaving(true);
    if (await moveEntry(editing.id, day)) setEditing(null);
    setSaving(false);
  }

  async function handleRemove() {
    if (!editing) return;
    setSaving(true);
    const res = await fetch(`/api/meal-plans/${planId}/entries/${editing.id}`, { method: "DELETE" }).catch(() => null);
    setSaving(false);
    // 404: already removed elsewhere, which is the end state the user wanted.
    if (!res || (!res.ok && res.status !== 404)) {
      toast({ title: "Failed to remove meal", variant: "destructive" });
      return;
    }
    setEditing(null);
    refresh();
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4 xl:grid-cols-(--week)" style={weekColumns(states)}>
        <ScrollToToday />
        {DAY_LABELS.map((label, day) => (
          <PlannerDayColumn
            key={day}
            label={label}
            dayNumber={dayNumber(weekStart, day)}
            state={states[day]!}
            entries={entries.filter((e) => e.dayOfWeek === day)}
            onAdd={() => openPicker(day)}
            onDrop={() => handleDrop(day)}
            onEditEntry={setEditing}
            onEntryDragStart={setDraggingId}
            onEntryDragEnd={() => setDraggingId(null)}
          />
        ))}
      </div>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="pr-10">{editing ? entryName(editing) : ""}</DialogTitle>
            <DialogDescription>Move this meal to another day, or take it off the plan</DialogDescription>
          </DialogHeader>
          <div role="group" aria-label="Move to" className="grid grid-cols-4 gap-2">
            {DAY_LABELS.map((label, day) => (
              <Button
                key={day}
                variant={editing?.dayOfWeek === day ? "secondary" : "outline"}
                aria-label={`Move to ${label} ${dayNumber(weekStart, day)}`}
                disabled={saving || editing?.dayOfWeek === day}
                onClick={() => handleMove(day)}
                className="h-14 tabular-nums"
              >
                {label} {dayNumber(weekStart, day)}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <ConfirmDelete
              name={editingName}
              title={`Remove ${editingName}`}
              description={
                linkedLeftovers.length > 0
                  ? `This removes ${editingName} from this week's plan, and ${linkedLeftovers.length} ${linkedLeftovers.length === 1 ? "leftover entry linked to it" : "leftover entries linked to it"} will show as an unknown meal. It can't be undone.`
                  : `This removes ${editingName} from this week's plan. It can't be undone.`
              }
              actionLabel="Remove from plan"
              onConfirm={handleRemove}
              trigger={
                <Button variant="outline" disabled={saving} className="text-destructive sm:mr-auto">
                  <Trash2 />
                  Remove from plan
                </Button>
              }
            />
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pickerDay !== null} onOpenChange={(open) => !open && setPickerDay(null)}>
        <DialogContent className="max-h-[80vh] sm:max-w-2xl overflow-y-auto">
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
                    className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    disabled={saving}
                  >
                    <RecipeCard recipe={recipe} linked={false} />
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
                        className="flex min-h-(--touch-target) w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-accent"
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
                  {saving ? "Adding" : "Add"}
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}
