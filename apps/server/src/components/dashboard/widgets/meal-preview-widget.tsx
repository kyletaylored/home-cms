"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UnifiedCalendarItem } from "@home-cms/shared";

const SLOT_ORDER = ["breakfast", "lunch", "dinner", "snack"];

// Items are the same date-filtered set the calendar-summary widget gets —
// this just narrows to today's meal-kind items, ordered breakfast through
// snack rather than however getUnifiedRange happened to sort them.
export function MealPreviewWidget({ items, today }: { items: UnifiedCalendarItem[]; today: string }) {
  const meals = items
    .filter((item): item is Extract<UnifiedCalendarItem, { kind: "meal" }> => item.kind === "meal" && item.date === today)
    .sort((a, b) => SLOT_ORDER.indexOf(a.mealSlot) - SLOT_ORDER.indexOf(b.mealSlot));

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">Today&apos;s meals</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {meals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No meals planned today</p>
        ) : (
          <ul className="space-y-1.5">
            {meals.map((meal) => (
              <li key={meal.id} className="flex items-center gap-2 text-sm">
                <span className="w-20 shrink-0 text-xs capitalize text-muted-foreground">{meal.mealSlot}</span>
                <span className="truncate">{meal.title}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href="/planner" className="inline-block text-xs font-medium text-primary underline">
          Open planner
        </Link>
      </CardContent>
    </Card>
  );
}
