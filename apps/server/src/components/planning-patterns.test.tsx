import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { MealPlanEntry, ShoppingItem } from "@home-cms/shared";
import { ShoppingGroup } from "./shopping-group";
import { PlannerDayColumn } from "./planner-day";
import { CalendarDayColumn } from "./calendar-day-column";

const item: ShoppingItem = { name: "Lemons", quantity: "3", category: "produce", ambiguous: true, sourceRecipes: [] };
const entry = {
  id: "a", planId: "p", recipeId: null, dayOfWeek: 1, mealSlot: "dinner", entryKind: "freeform",
  leftoverSourceEntryId: null, freeformLabel: "Eating out", complexityOverride: null, gcalEventId: null,
} as MealPlanEntry;

describe("planning patterns", () => {
  it("shopping group shows checked state, count and the amount badge", () => {
    const html = renderToStaticMarkup(
      <ShoppingGroup title="Need to buy" items={[item]} checked={{ Lemons: true }} onToggle={() => {}} />,
    );
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("line-through");
    expect(html).toContain("1 picked up");
    expect(html).toContain("check amount");
    expect(html).toContain("min-h-14");
  });

  it("shopping group says when it is empty", () => {
    const html = renderToStaticMarkup(<ShoppingGroup title="Check pantry" items={[]} checked={{}} onToggle={() => {}} />);
    expect(html).toContain("Nothing in this list yet.");
  });

  it("planner day marks today and groups by slot", () => {
    const html = renderToStaticMarkup(<PlannerDayColumn label="Tue" dayNumber={16} state="today" entries={[entry]} />);
    expect(html).toContain("bg-primary-strong");
    expect(html).toContain(">Today");
    expect(html).toContain("Dinner");
    expect(html).toContain("Eating out");
    expect(html).toContain('aria-label="Add a meal for Tue"');
  });

  it("calendar day shows member name, done state and the empty line", () => {
    const members = { m: { id: "m", name: "Kid 1", avatarColor: "#4c78a6" } };
    const html = renderToStaticMarkup(
      <CalendarDayColumn
        date="2026-06-16"
        today="2026-06-16"
        membersById={members}
        items={[{ kind: "task", id: "t", title: "Homework", date: "2026-06-16", completed: true, memberId: "m" }]}
      />,
    );
    expect(html).toContain("line-through");
    expect(html).toContain("Task · Kid 1 · done");
    expect(html).toContain("bg-primary-strong");
    expect(html).not.toContain("--member:"); // done: the fill is gone
    const open = renderToStaticMarkup(
      <CalendarDayColumn
        date="2026-06-17"
        today="2026-06-16"
        membersById={members}
        items={[{ kind: "task", id: "t", title: "Homework", date: "2026-06-17", completed: false, memberId: "m" }]}
      />,
    );
    expect(open).toContain("--member:#4c78a6");
    expect(open).not.toContain("bg-primary-strong text");
    expect(renderToStaticMarkup(<CalendarDayColumn date="2026-06-17" today="2026-06-16" membersById={{}} items={[]} />)).toContain("No events");
  });
});
