"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CalendarFilters, CalendarViewKind } from "./types";

const VIEWS: Array<{ value: CalendarViewKind; label: string }> = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "agenda", label: "Agenda" },
];

const FILTERS: Array<{ key: keyof CalendarFilters; label: string }> = [
  { key: "events", label: "Events" },
  { key: "meals", label: "Meals" },
  { key: "tasks", label: "Tasks" },
  { key: "chores", label: "Chores" },
];

export function ViewSwitcher({
  view,
  onViewChange,
  filters,
  onFiltersChange,
}: {
  view: CalendarViewKind;
  onViewChange: (view: CalendarViewKind) => void;
  filters: CalendarFilters;
  onFiltersChange: (filters: CalendarFilters) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs value={view} onValueChange={(v) => onViewChange(v as CalendarViewKind)}>
        <TabsList>
          {VIEWS.map((v) => (
            <TabsTrigger key={v.value} value={v.value}>
              {v.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {FILTERS.map((f) => (
          <label key={f.key} className="flex min-h-(--touch-target) min-w-(--touch-target) items-center gap-1.5 text-muted-foreground">
            <input
              type="checkbox"
              checked={filters[f.key]}
              onChange={(e) => onFiltersChange({ ...filters, [f.key]: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-input"
            />
            {f.label}
          </label>
        ))}
      </div>
    </div>
  );
}
