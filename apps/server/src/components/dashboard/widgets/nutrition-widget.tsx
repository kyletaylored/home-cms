"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { Progress } from "@/components/ui/progress";
import type { FoodGroupProgress } from "@/lib/planner/nutrition";
import { useIsPairedScreen } from "@/components/screen-mode";
import { WidgetLink } from "../widget-link";

/** The food groups in this week's meal plan, against the household's goals. */
export function NutritionWidget({ groups }: { groups: FoodGroupProgress[] }) {
  const isScreen = useIsPairedScreen();
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">Nutrition this week</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {groups.length === 0 ? (
          <EmptyState title="No nutrition goals" className="py-6" />
        ) : (
          groups.map(({ group, planned, goal }) => (
            <Progress
              key={group}
              label={<span className="capitalize">{group}</span>}
              value={planned}
              max={goal}
              valueText={`${planned} of ${goal}`}
            />
          ))
        )}
        {!isScreen && <WidgetLink href="/planner">Open planner</WidgetLink>}
      </CardContent>
    </Card>
  );
}
