"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { OwnedRow } from "@/components/owned-row";
import { useIsPairedScreen } from "@/components/screen-mode";
import { WidgetLink } from "../widget-link";

const SLOT_ORDER = ["breakfast", "lunch", "dinner", "snack"];

// Items are the same date-filtered set the calendar-summary widget gets —
// this just narrows to today's meal-kind items, ordered breakfast through
// snack rather than however getUnifiedRange happened to sort them.
export function MealPreviewWidget({ items, today }: { items: UnifiedCalendarItem[]; today: string }) {
  const isScreen = useIsPairedScreen();
  const meals = items
    .filter((item): item is Extract<UnifiedCalendarItem, { kind: "meal" }> => item.kind === "meal" && item.date === today)
    .sort((a, b) => SLOT_ORDER.indexOf(a.mealSlot) - SLOT_ORDER.indexOf(b.mealSlot));

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle>Today&apos;s meals</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {meals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No meals planned today</p>
        ) : (
          <ul className="space-y-1.5">
            {meals.map((meal) => (
              <li key={meal.id}>
                <OwnedRow compact avatar="none" owner={null} title={meal.title} meta={<span className="capitalize">{meal.mealSlot}</span>} />
              </li>
            ))}
          </ul>
        )}
        {!isScreen && <WidgetLink href="/planner">Open planner</WidgetLink>}
      </CardContent>
    </Card>
  );
}
