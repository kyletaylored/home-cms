"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { FOOD_GROUPS } from "@home-cms/shared";
import type { MealPlanEntry } from "@home-cms/shared";

interface NutritionGoals {
  vegetable_per_week?: number;
  protein_per_week?: number;
  grain_per_week?: number;
  [key: string]: number | undefined;
}

export function NutritionPanel({ weekStart }: { weekStart: string }) {
  const [open, setOpen] = useState(true);
  const [goals, setGoals] = useState<NutritionGoals>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(false);
      try {
        const [settingsRes, planRes] = await Promise.all([
          fetch("/api/settings"),
          fetch(`/api/meal-plans?week_start=${weekStart}`),
        ]);
        if (!planRes.ok) throw new Error("Failed to load meal plan");
        // /api/settings is admin-only; a 403 simply means goals aren't readable by this role.
        if (!settingsRes.ok && settingsRes.status !== 403) throw new Error("Failed to load settings");
        const settingsJson = settingsRes.ok ? await settingsRes.json() : null;
        const planJson = await planRes.json();
        if (cancelled) return;

        let parsedGoals: NutritionGoals = {};
        try {
          const parsed: unknown = JSON.parse(settingsJson?.data?.nutrition_goals ?? "{}");
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            parsedGoals = parsed as NutritionGoals;
          }
        } catch {
          parsedGoals = {};
        }

        const entries: MealPlanEntry[] = planJson.data?.entries ?? [];
        const groupCounts: Record<string, number> = {};
        for (const entry of entries) {
          for (const group of entry.recipe?.foodGroups ?? []) {
            groupCounts[group] = (groupCounts[group] ?? 0) + 1;
          }
        }

        setGoals(parsedGoals);
        setCounts(groupCounts);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [weekStart]);

  const trackedGroups = FOOD_GROUPS.filter((group) => `${group}_per_week` in goals);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        type="button"
        className="flex min-h-(--touch-target) w-full items-center justify-between px-4 py-3 text-sm font-medium"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        Nutrition coverage this week
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && (
        <div className="space-y-3 border-t border-border px-4 py-4">
          {loading && <p className="text-sm text-muted-foreground">Loading</p>}
          {!loading && error && (
            <p className="text-sm text-muted-foreground">Could not load nutrition coverage</p>
          )}
          {!loading && !error && trackedGroups.length === 0 && (
            <p className="text-sm text-muted-foreground">No nutrition goals set</p>
          )}
          {!loading &&
            !error &&
            trackedGroups.map((group) => {
              const goal = goals[`${group}_per_week`] ?? 0;
              const count = counts[group] ?? 0;
              const pct = goal > 0 ? Math.min(100, Math.round((count / goal) * 100)) : 0;
              const complete = pct >= 100;
              return (
                <div key={group} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-sm capitalize text-muted-foreground">
                    {group}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={complete ? "h-full rounded-full bg-primary transition-[width]" : "h-full rounded-full bg-primary/60 transition-[width]"}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right text-sm tabular-nums">
                    {count}/{goal}
                  </span>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
