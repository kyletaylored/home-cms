import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { bearerAuth, commonErrors, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

// GET /meal-plans is a get-or-create: it looks up the plan for the given
// Monday (week_start), creating an empty one if none exists yet, then joins
// in that week's entries (each with its recipe, if any, already serialized).
// There is no separate POST /meal-plans — a plan is implicitly created by
// requesting its week.
const MealPlanWithEntriesSchema = Schemas.MealPlan.extend({
  entries: z.array(Schemas.MealPlanEntry),
});

const UpdatePlanRequestSchema = z.object({ notes: z.string().nullable().optional() });

const AutofillRequestSchema = z.object({
  overwriteExisting: z.boolean().openapi({
    description:
      "If true, deletes and replaces any existing dinner entries for the week; if false, only " +
      "fills days that have no dinner entry yet.",
  }),
});

const WeekStartQuerySchema = z.object({
  week_start: z
    .string()
    .openapi({ example: "2026-07-13", description: "Must be a Monday (ISO date, YYYY-MM-DD)." }),
});

export function registerMealPlanPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/meal-plans",
    tags: ["Meal Plans"],
    summary: "Get (or implicitly create) the meal plan for a given week",
    description:
      "Looks up the plan whose weekStart matches the `week_start` query param; if none exists yet, " +
      "creates an empty one attributed to the caller. Always returns the plan with that week's " +
      "entries joined in, each entry carrying its serialized recipe (if entryKind is \"recipe\").",
    security: bearerAuth,
    request: { query: WeekStartQuerySchema },
    responses: {
      200: jsonResponse(MealPlanWithEntriesSchema, "The week's plan, created if it didn't exist"),
      400: jsonResponse(z.null(), "week_start is missing or is not a Monday"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/meal-plans/{planId}",
    tags: ["Meal Plans"],
    summary: "Update a meal plan's notes",
    security: bearerAuth,
    request: {
      params: z.object({ planId: z.string() }),
      body: jsonBody(UpdatePlanRequestSchema),
    },
    responses: {
      200: jsonResponse(Schemas.MealPlan, "Updated plan"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/meal-plans/{planId}/entries",
    tags: ["Meal Plans"],
    summary: "Add an entry to a meal plan",
    description:
      "Body shape depends on entryKind (discriminated union): \"recipe\" requires recipeId, " +
      "\"leftovers\" requires leftoverSourceEntryId (another entry in the same plan), \"freeform\" " +
      "requires a non-empty freeformLabel.",
    security: bearerAuth,
    request: {
      params: z.object({ planId: z.string() }),
      body: jsonBody(Schemas.CreateEntry),
    },
    responses: {
      201: jsonResponse(Schemas.MealPlanEntry, "Created entry"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: jsonResponse(z.null(), "Meal plan, recipe or leftovers source not found"),
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/meal-plans/{planId}/entries/{id}",
    tags: ["Meal Plans"],
    summary: "Reschedule a meal plan entry",
    description: "Only dayOfWeek and/or mealSlot can be changed — moves the entry within the plan grid.",
    security: bearerAuth,
    request: {
      params: z.object({ planId: z.string(), id: z.string() }),
      body: jsonBody(Schemas.UpdateEntry),
    },
    responses: {
      200: jsonResponse(Schemas.MealPlanEntry, "Updated entry"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: jsonResponse(z.null(), "Entry not found"),
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/meal-plans/{planId}/entries/{id}",
    tags: ["Meal Plans"],
    summary: "Remove an entry from a meal plan",
    description:
      "If the entry has a linked Google Calendar event (gcalEventId), best-effort deletes that " +
      "event too (failures are swallowed — the entry is removed either way).",
    security: bearerAuth,
    request: { params: z.object({ planId: z.string(), id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      404: jsonResponse(z.null(), "Entry not found"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/meal-plans/{planId}/autofill",
    tags: ["Meal Plans"],
    summary: "Auto-populate a week's dinner entries (family manager or admin only)",
    description:
      "Not a preview/suggestion endpoint — it directly inserts new \"recipe\" dinner entries (one " +
      "per day, Monday–Sunday) into the plan and returns the ones it created. Selection weighs " +
      "recipe rating, kid-friendliness, and under-represented food groups (per the household's " +
      "nutrition goals setting) against complexity caps (COMPLEXITY_WEEKDAY_MAX/WEEKEND_MAX) and " +
      "exclusions: recipes hard-avoided by any family member (severity \"avoid\"), recipes cooked " +
      "within the last 14 days, and — if Kids Mode is enabled — non-kid-friendly recipes; a " +
      "top-5-by-score shortlist is then picked via weighted random choice, so re-running autofill " +
      "does not always produce the same plan. With overwriteExisting: false, days that already have " +
      "a dinner entry are left untouched and skipped (they won't appear in the response); with " +
      "true, those entries are deleted and replaced. Only the \"dinner\" meal slot is touched — " +
      "breakfast/lunch/snack entries are never created or removed by this endpoint. A day is also " +
      "silently skipped (not an error) if no recipe candidates remain after filtering.",
    security: bearerAuth,
    request: {
      params: z.object({ planId: z.string() }),
      body: jsonBody(AutofillRequestSchema),
    },
    responses: {
      200: jsonResponse(z.array(Schemas.MealPlanEntry), "Newly created dinner entries (may be empty)"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: jsonResponse(z.null(), "Meal plan not found"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/meal-plans/{planId}/export",
    tags: ["Meal Plans"],
    summary: "Export a meal plan's dinners as an .ics calendar file",
    description:
      "Not a JSON envelope response — success returns raw text/calendar content (RFC 5545) with a " +
      "Content-Disposition: attachment header, for households that don't want to link Google " +
      "Calendar (same event-time logic as the Google Calendar sync feature, computeEventTimes, just " +
      "written to a file instead of pushed via the Calendar API). Only \"dinner\" slot entries are " +
      "included; leftovers/freeform entries with no resolvable recipe are still included with a " +
      "best-effort summary (\"Leftovers\" or the freeform label) and zero duration. Error responses " +
      "(e.g. 404) fall back to the normal { data, error } JSON envelope.",
    security: bearerAuth,
    request: { params: z.object({ planId: z.string() }) },
    responses: {
      200: {
        description: "An .ics calendar file",
        content: { "text/calendar": { schema: { type: "string", format: "binary" } } },
      },
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/shopping-list",
    tags: ["Shopping List"],
    summary: "Get the aggregated shopping list for a given week",
    description:
      "Aggregates ingredients across that week's \"dinner\" entries only (leftovers/freeform entries " +
      "contribute nothing). Quantities are summed when every source uses the same unit; otherwise " +
      "they're joined as a literal \"3 cups + 2 tbsp\" string and the item is flagged ambiguous: " +
      "true. Items are split into needToBuy vs. checkPantry by ingredient category (staples default " +
      "to needToBuy), and merged with persisted household tick state from shopping_list_checks. " +
      "If no plan exists yet for week_start, returns an empty list rather than 404 — " +
      "unlike GET /meal-plans, this endpoint never creates a plan as a side effect.",
    security: bearerAuth,
    request: { query: WeekStartQuerySchema },
    responses: {
      200: jsonResponse(Schemas.ShoppingList, "Aggregated shopping list for the week"),
      400: jsonResponse(z.null(), "week_start is required"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/shopping-list/checks",
    tags: ["Shopping List"],
    summary: "Set whether a shopping list item is ticked for a week",
    description:
      "Idempotently marks a catalog ingredient as picked up (checked: true, upserting a " +
      "shopping_list_checks row attributed to the caller's linked family member) or unticked " +
      "(checked: false, deleting the row). Ticks are shared across the household for the week " +
      "and survive reloads and meal-plan edits. Never creates a meal plan as a side effect.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.SetShoppingCheck) },
    responses: {
      200: jsonResponse(Schemas.ShoppingCheckState, "Updated check state for the item and week"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: jsonResponse(z.null(), "Ingredient not found"),
    },
  });
}
