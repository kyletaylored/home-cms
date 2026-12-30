"use client";

import { useState } from "react";
import { MEAL_SLOTS, type MealPlan, type MealSlot, type Poll } from "@home-cms/shared";
import { SLOT_LABELS } from "@/components/planner-day";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { send } from "@/lib/send";
import { eventTimes, weekAndDay } from "./plan-dates";

export type PollOption = Poll["options"][number];

/** Puts a winning choice in the meal plan or on the calendar. */
export function PlanWinnerDialog({ option, today, onClose }: { option: PollOption; today: string; onClose: () => void }) {
  const { toast } = useToast();
  const [place, setPlace] = useState<"meal" | "event">(option.recipeId ? "meal" : "event");
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState<MealSlot>("dinner");
  const [time, setTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addMeal() {
    const { weekStart, dayOfWeek } = weekAndDay(date);
    const plan = await send<MealPlan>(`/api/meal-plans?week_start=${weekStart}`, "GET");
    if ("problem" in plan) return plan;
    return send(`/api/meal-plans/${plan.data.id}/entries`, "POST", {
      dayOfWeek,
      mealSlot: slot,
      ...(option.recipeId ? { entryKind: "recipe", recipeId: option.recipeId } : { entryKind: "freeform", freeformLabel: option.label }),
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await (place === "meal"
      ? addMeal()
      : send("/api/calendar-events", "POST", { title: option.label, ...eventTimes(date, time) }));
    setSaving(false);
    if ("problem" in result) return setError(result.problem);
    toast({ title: place === "meal" ? "Added to the meal plan" : "Added to the calendar" });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="break-words pr-10">Plan {option.label}</DialogTitle>
          <DialogDescription>Put the result where the family will see it</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error && (
            <Alert variant="error" title="Couldn't add it">
              {error}
            </Alert>
          )}
          <div role="group" aria-label="Add to" className="flex flex-wrap gap-2">
            <FilterChip pressed={place === "meal"} onPressedChange={() => setPlace("meal")}>
              Meal plan
            </FilterChip>
            <FilterChip pressed={place === "event"} onPressedChange={() => setPlace("event")}>
              Calendar
            </FilterChip>
          </div>
          <Field label="Date" required>
            {(control) => (
              <Input
                {...control}
                type="date"
                max="9999-12-31"
                className="min-h-(--touch-target)"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            )}
          </Field>
          {place === "meal" ? (
            <div role="group" aria-labelledby="plan-meal" className="space-y-2">
              <p id="plan-meal" className="text-sm font-medium">
                Meal
              </p>
              <div className="flex flex-wrap gap-2">
                {MEAL_SLOTS.map((meal) => (
                  <FilterChip key={meal} pressed={slot === meal} onPressedChange={() => setSlot(meal)}>
                    {SLOT_LABELS[meal]}
                  </FilterChip>
                ))}
              </div>
            </div>
          ) : (
            <Field label="Starts at" helper="Leave empty for all day.">
              {(control) => (
                <Input {...control} type="time" className="min-h-(--touch-target)" value={time} onChange={(e) => setTime(e.target.value)} />
              )}
            </Field>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" className="min-h-(--touch-target)" disabled={saving} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="min-h-(--touch-target)" loading={saving} disabled={!date}>
              {place === "meal" ? "Add to meal plan" : "Add to calendar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
