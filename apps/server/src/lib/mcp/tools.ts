import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { FOOD_GROUPS, MEAL_SLOTS, type AssistantPermission, type Recipe, type UnifiedCalendarItem } from "@home-cms/shared";
import { invalidError, notFoundError } from "@/lib/api/errors";
import { addDays } from "@/lib/calendar/dateRange";
import { getUnifiedRange } from "@/lib/calendar/getUnifiedRange";
import { completeChore } from "@/lib/chores/completeChore";
import { getBalance } from "@/lib/chores/getBalance";
import { getChoreBoard } from "@/lib/chores/getChoreBoard";
import { currentWeekStart } from "@/lib/date";
import { householdTimeZone, householdToday, householdWeekStart } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { calendarEvents, familyMembers, ingredients, mealPlanEntries, recipes } from "@/lib/db/schema";
import { getActiveListsWithItems } from "@/lib/lists/getListsWithItems";
import { addListItem, createList, deleteList, deleteListItem, updateListItem } from "@/lib/lists/service";
import {
  addMealPlanEntry,
  deleteMealPlanEntry,
  findMealPlan,
  getOrCreateMealPlan,
} from "@/lib/planner/service";
import { getMemberAvoidances } from "@/lib/recipes/avoidances";
import { findCatalogMatch, suggestCatalogItems } from "@/lib/recipes/catalog-match";
import { createRecipe, deleteRecipe, getRecipeDetail, searchRecipes } from "@/lib/recipes/service";
import { aggregateShoppingList } from "@/lib/shopping/aggregate";
import { setShoppingCheck } from "@/lib/shopping/checks";
import { createTask, deleteTask, listTasks, updateTask } from "@/lib/tasks/service";
import { getUnitsPreferences } from "@/lib/units/getUnitsPreferences";
import type { AssistantSession } from "./connections";

// Everything an assistant can do. What isn't here, it can't do: there is deliberately no tool for settings, users,
// keys, PINs, backups, resets, rewards, payouts or other connections, whatever the member's role is.
//
// Tools call the same functions as the REST routes, which check the input with the shared schemas. The input schemas
// here only describe it to the assistant and keep sizes sensible.

export interface AssistantTool<T extends z.ZodObject = z.ZodObject> {
  name: string;
  title: string;
  description: string;
  /** Every one of these is needed. Without them the tool isn't offered, and calling it fails. */
  needs: AssistantPermission[];
  kind: "read" | "change" | "delete";
  input: T;
  /** `summary` is what the activity log says. A change without one did nothing. */
  run: (session: AssistantSession, input: z.infer<T>) => Promise<{ data: unknown; summary?: string }>;
}

function tool<T extends z.ZodObject>(definition: AssistantTool<T>): AssistantTool {
  return definition as unknown as AssistantTool;
}

const MAX_CALENDAR_DAYS = 62;

/** The calendar shows other areas too. Each needs its own permission. */
const CALENDAR_NEEDS: Record<UnifiedCalendarItem["kind"], AssistantPermission> = {
  event: "calendar:read",
  meal: "meals:read",
  task: "tasks:read",
  chore: "chores:read",
};

const id = z.string().min(1).max(100);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, "Use a date that exists")
  .refine((value) => value >= "2000" && value < "2100", "Use a year from 2000 to 2099");
const label = z.string().trim().min(1).max(200);
const text = z.string().trim().max(20_000);

const mondayOf = (day: string) => currentWeekStart(new Date(`${day}T12:00:00Z`), "UTC");
const quoted = (value: string) => `"${value}"`;

async function memberNames(): Promise<Map<string, string>> {
  const rows = await db.select({ id: familyMembers.id, name: familyMembers.name }).from(familyMembers);
  return new Map(rows.map((row) => [row.id, row.name]));
}

async function requireMember(memberId: string): Promise<string> {
  const name = (await memberNames()).get(memberId);
  if (!name) throw notFoundError("Family member not found");
  return name;
}

type PlanEntry = NonNullable<Awaited<ReturnType<typeof findMealPlan>>>["entries"][number];

/** The recipe leftovers come from, also when they are leftovers of leftovers. */
async function leftoverRecipe(entry: Pick<PlanEntry, "leftoverSourceEntryId">) {
  let sourceId = entry.leftoverSourceEntryId;
  for (let step = 0; sourceId && step < 10; step++) {
    const source = await db.query.mealPlanEntries.findFirst({ where: eq(mealPlanEntries.id, sourceId) });
    if (source?.recipeId) return getRecipeDetail(source.recipeId);
    sourceId = source?.leftoverSourceEntryId ?? null;
  }
  return null;
}

/** Starts the line of a recipe's steps that names ingredients the app couldn't match. */
const NOT_IN_CATALOG = "Also needed, not in the ingredient list: ";

/** Who avoids something in a recipe, and what that leaves out. A list is only as good as the ingredients behind it. */
async function allergyInfo(recipe: Pick<Recipe, "id" | "avoidanceFlags" | "instructions"> | null | undefined) {
  const known = recipe && (await db.query.ingredients.findFirst({ where: eq(ingredients.recipeId, recipe.id) }));
  if (!recipe || !known) return { avoidanceFlags: null };
  const unchecked = recipe.instructions?.split("\n").find((line) => line.startsWith(NOT_IN_CATALOG));
  return {
    avoidanceFlags: recipe.avoidanceFlags ?? [],
    ...(unchecked && { notCheckedForAllergies: unchecked.slice(NOT_IN_CATALOG.length) }),
  };
}

async function describeMeal(weekStart: string, entry: PlanEntry) {
  const leftoversOf = entry.entryKind === "leftovers" ? await leftoverRecipe(entry) : null;
  const recipe = entry.recipe ?? leftoversOf;
  return {
    entryId: entry.id,
    date: addDays(weekStart, entry.dayOfWeek),
    mealSlot: entry.mealSlot,
    kind: entry.entryKind,
    recipeId: entry.recipeId,
    name:
      entry.recipe?.name ??
      entry.freeformLabel ??
      (entry.entryKind === "leftovers" ? (leftoversOf ? `Leftovers of ${leftoversOf.name}` : "Leftovers") : "Meal"),
    ...(await allergyInfo(recipe)),
  };
}

export const ASSISTANT_TOOLS: readonly AssistantTool[] = [
  // Looking things up
  tool({
    name: "get_household",
    title: "Household",
    description:
      "Who is in the family, with the ids other tools need, plus today's date, this week's Monday and the time zone. " +
      "Includes foods each person avoids if meals or recipes are allowed. Call this first.",
    needs: [],
    kind: "read",
    input: z.object({}),
    run: async (session) => {
      const seesFood = session.permissions.has("meals:read") || session.permissions.has("recipes:read");
      const members = await db
        .select({ id: familyMembers.id, name: familyMembers.name, isKid: familyMembers.isKid })
        .from(familyMembers);
      const [today, weekStart, timeZone] = await Promise.all([
        householdToday(),
        householdWeekStart(),
        householdTimeZone(),
      ]);
      return {
        data: {
          today,
          weekStart,
          timeZone,
          actingAs: session.memberId,
          members: await Promise.all(
            members.map(async (member) => ({
              id: member.id,
              name: member.name,
              isKid: Boolean(member.isKid),
              ...(seesFood && {
                avoids: (await getMemberAvoidances(member.id)).map((avoidance) => ({
                  food: avoidance.avoidanceValue,
                  severity: avoidance.severity,
                })),
              }),
            })),
          ),
        },
      };
    },
  }),
  tool({
    name: "get_calendar",
    title: "Calendar",
    description:
      `Events between two dates, up to ${MAX_CALENDAR_DAYS} days, with the meals, dated tasks and chores this connection ` +
      "may see. Times are in the household's time zone.",
    needs: ["calendar:read"],
    kind: "read",
    input: z.object({ start: date, end: date.describe("Last day, included") }),
    run: async (session, { start, end }) => {
      if (end < start) throw invalidError("end must not be before start");
      if (end > addDays(start, MAX_CALENDAR_DAYS)) throw invalidError(`Ask for ${MAX_CALENDAR_DAYS} days or fewer`);
      const items = (await getUnifiedRange(start, end)).filter(({ kind }) => session.permissions.has(CALENDAR_NEEDS[kind]));
      const eventIds = items.filter((item) => item.kind === "event").map((item) => item.id);
      const events = eventIds.length
        ? await db.select().from(calendarEvents).where(inArray(calendarEvents.id, eventIds))
        : [];
      const byId = new Map(events.map((event) => [event.id, event]));
      return {
        data: items.map((item) => {
          const event = item.kind === "event" ? byId.get(item.id) : undefined;
          if (!event) return item;
          return {
            ...item,
            startAt: event.startAt,
            endAt: event.endAt,
            location: event.location,
            description: event.description,
          };
        }),
      };
    },
  }),
  tool({
    name: "get_meal_plan",
    title: "Meal plan",
    description:
      "The meals planned in the week of a date (this week if left out), with anyone who avoids something in them. " +
      "avoidanceFlags null means the app doesn't know what is in the meal, and notCheckedForAllergies names ingredients it " +
      "couldn't check. Don't call either safe for anyone.",
    needs: ["meals:read"],
    kind: "read",
    input: z.object({ date: date.optional() }),
    run: async (_session, input) => {
      const weekStart = mondayOf(input.date ?? (await householdToday()));
      const plan = await findMealPlan(weekStart);
      return {
        data: {
          weekStart,
          notes: plan?.notes ?? null,
          meals: await Promise.all((plan?.entries ?? []).map((entry) => describeMeal(weekStart, entry))),
        },
      };
    },
  }),
  tool({
    name: "search_recipes",
    title: "Search recipes",
    description:
      "The family's recipes, by name, cuisine or how hard they are (complexity 1 to 5). avoidanceFlags says who avoids " +
      "something in a recipe. null means the app doesn't know, and notCheckedForAllergies names what it couldn't check.",
    needs: ["recipes:read"],
    kind: "read",
    input: z.object({
      search: z.string().max(200).optional(),
      cuisine: z.string().max(100).optional(),
      maxComplexity: z.number().int().min(1).max(5).optional(),
      kidFriendlyOnly: z.boolean().optional(),
      page: z.number().int().min(1).max(10_000).default(1),
    }),
    run: async (_session, input) => {
      const { items, total } = await searchRecipes({
        search: input.search,
        cuisine: input.cuisine,
        complexityMax: input.maxComplexity,
        kidFriendly: input.kidFriendlyOnly ? 1 : undefined,
        page: input.page,
        limit: 25,
      });
      return {
        data: {
          total,
          page: input.page,
          recipes: await Promise.all(
            items.map(async (recipe) => ({
              id: recipe.id,
              name: recipe.name,
              cuisine: recipe.cuisine,
              complexity: recipe.complexity,
              kidFriendly: Boolean(recipe.kidFriendly),
              prepMinutes: recipe.prepMinutes,
              cookMinutes: recipe.cookMinutes,
              foodGroups: recipe.foodGroups,
              tags: recipe.tags,
              avgRating: recipe.avgRating ?? null,
              ...(await allergyInfo(recipe)),
            })),
          ),
        },
      };
    },
  }),
  tool({
    name: "get_recipe",
    title: "Recipe",
    description: "One recipe with its ingredients, steps, ratings and who avoids something in it (null if the app doesn't know).",
    needs: ["recipes:read"],
    kind: "read",
    input: z.object({ recipeId: id }),
    run: async (_session, { recipeId }) => {
      const recipe = await getRecipeDetail(recipeId);
      return {
        data: {
          id: recipe.id,
          name: recipe.name,
          description: recipe.description,
          instructions: recipe.instructions,
          servings: recipe.servings,
          prepMinutes: recipe.prepMinutes,
          cookMinutes: recipe.cookMinutes,
          complexity: recipe.complexity,
          cuisine: recipe.cuisine,
          source: recipe.source,
          avgRating: recipe.avgRating,
          ...(await allergyInfo(recipe)),
          ingredients: recipe.ingredients.map((ingredient) => ({
            catalogId: ingredient.catalogId,
            name: ingredient.name,
            quantity: ingredient.quantity,
            optional: Boolean(ingredient.optional),
          })),
          ratings: recipe.ratings.map(({ rating, ratedBy, notes, cookedOn }) => ({ rating, ratedBy, notes, cookedOn })),
        },
      };
    },
  }),
  tool({
    name: "get_shopping_list",
    title: "Shopping list",
    description:
      "What the week's planned dinners need, worked out from their recipes. You can tick these but not add to them. Other " +
      "groceries, such as milk, go on one of the family's own lists: see get_lists.",
    needs: ["lists:read"],
    kind: "read",
    input: z.object({ date: date.optional().describe("Any day in the week. This week if left out") }),
    run: async (session, input) => {
      const list = await aggregateShoppingList(mondayOf(input.date ?? (await householdToday())));
      // Which dinner an item is for is part of the meal plan.
      if (session.permissions.has("meals:read")) return { data: list };
      return { data: JSON.parse(JSON.stringify(list, (key, value) => (key === "sourceRecipes" ? undefined : value))) };
    },
  }),
  tool({
    name: "get_lists",
    title: "Lists",
    description: "The family's own lists (groceries, packing, wishes) with their items.",
    needs: ["lists:read"],
    kind: "read",
    input: z.object({}),
    run: async () => ({
      data: (await getActiveListsWithItems()).map((list) => ({
        id: list.id,
        name: list.name,
        items: list.items.map((item) => ({ id: item.id, label: item.label, checked: Boolean(item.checked) })),
      })),
    }),
  }),
  tool({
    name: "get_tasks",
    title: "Tasks",
    description: "One-off to-dos that aren't done yet. Set includeDone to also get the 50 most recently finished.",
    needs: ["tasks:read"],
    kind: "read",
    input: z.object({ includeDone: z.boolean().default(false) }),
    run: async (_session, { includeDone }) => {
      const all = await listTasks();
      const done = all
        .filter((task) => task.completedAt)
        .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
        .slice(0, 50);
      return {
        data: [...all.filter((task) => !task.completedAt), ...(includeDone ? done : [])].map((task) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          dueAt: task.dueAt,
          assignedMemberId: task.assignedMemberId,
          completedAt: task.completedAt,
        })),
      };
    },
  }),
  tool({
    name: "get_chores",
    title: "Chores",
    description: "Today's chore board: who has which chore, whether it's due, and whether it's done. memberId null means anyone can do it.",
    needs: ["chores:read"],
    kind: "read",
    input: z.object({}),
    run: async () => ({
      data: (await getChoreBoard()).map((item) => ({
        choreId: item.chore.id,
        name: item.chore.name,
        memberId: item.memberId,
        due: item.due,
        done: item.done,
        completedByMemberId: item.completedByMemberId,
        points: item.chore.pointsValue,
        currencyCents: item.chore.currencyValueCents,
      })),
    }),
  }),
  tool({
    name: "get_balances",
    title: "Balances",
    description: "Points and money each family member has saved. Spending is only possible in the app, with the PIN.",
    needs: ["balances:read"],
    kind: "read",
    input: z.object({}),
    run: async () => {
      const [names, units] = await Promise.all([memberNames(), getUnitsPreferences()]);
      return {
        data: {
          currency: units.currency,
          balances: await Promise.all(
            [...names].map(async ([memberId, name]) => ({ name, ...(await getBalance(memberId)) })),
          ),
        },
      };
    },
  }),

  // Adding and changing
  tool({
    name: "create_list",
    title: "Create a list",
    description: "Makes a new list. Check get_lists first: one that fits may already exist.",
    needs: ["lists:write"],
    kind: "change",
    input: z.object({ name: label }),
    run: async (session, input) => {
      const list = await createList(input, session.memberId);
      return { data: { id: list.id, name: list.name }, summary: `Created the list ${quoted(list.name)}` };
    },
  }),
  tool({
    name: "add_list_items",
    title: "Add to a list",
    description: "Adds items to one of the family's lists, such as milk to the groceries.",
    needs: ["lists:write"],
    kind: "change",
    input: z.object({ listId: id, items: z.array(label).min(1).max(50) }),
    run: async (session, { listId, items }) => {
      const list = (await getActiveListsWithItems()).find((candidate) => candidate.id === listId);
      if (!list) throw notFoundError("List not found");
      const added = [];
      for (const item of items) added.push(await addListItem(listId, { label: item }, session.memberId));
      return {
        data: added.map((item) => ({ id: item.id, label: item.label })),
        summary: `Added ${items.map(quoted).join(", ")} to the list ${quoted(list.name)}`,
      };
    },
  }),
  tool({
    name: "check_list_item",
    title: "Tick a list item",
    description: "Ticks an item on one of the family's lists, or unticks it.",
    needs: ["lists:write"],
    kind: "change",
    input: z.object({ listId: id, itemId: id, checked: z.boolean() }),
    run: async (_session, { listId, itemId, checked }) => {
      const item = await updateListItem(listId, itemId, { checked: checked ? 1 : 0 });
      return {
        data: { id: item.id, label: item.label, checked },
        summary: `${checked ? "Ticked" : "Unticked"} ${quoted(item.label)}`,
      };
    },
  }),
  tool({
    name: "check_shopping_item",
    title: "Tick a shopping item",
    description: "Ticks an ingredient on the week's shopping list, or unticks it. Uses catalogId and weekStart from get_shopping_list.",
    needs: ["lists:write"],
    kind: "change",
    input: z.object({ weekStart: date, catalogId: id, checked: z.boolean() }),
    run: async (session, input) => {
      const list = await aggregateShoppingList(input.weekStart);
      const item = [...list.needToBuy, ...list.checkPantry].find((entry) => entry.catalogId === input.catalogId);
      if (!item) throw notFoundError("That ingredient isn't on this week's shopping list");
      await setShoppingCheck(input, session.memberId);
      return {
        data: { name: item.name, checked: input.checked },
        summary: `${input.checked ? "Ticked" : "Unticked"} ${quoted(item.name)} on the shopping list`,
      };
    },
  }),
  tool({
    name: "add_task",
    title: "Add a task",
    description: "Adds a one-off to-do, with an optional due date and person.",
    needs: ["tasks:write"],
    kind: "change",
    input: z.object({
      title: label,
      description: text.optional(),
      dueDate: date.optional(),
      dueTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM, 24-hour")
        .optional()
        .describe("In the household's time zone. Needs dueDate"),
      assignedMemberId: id.optional(),
    }),
    run: async (session, input) => {
      if (input.dueTime && !input.dueDate) throw invalidError("dueTime needs a dueDate");
      if (input.assignedMemberId) await requireMember(input.assignedMemberId);
      const task = await createTask(
        {
          title: input.title,
          description: input.description,
          dueAt: input.dueDate && `${input.dueDate}T${input.dueTime ?? "09:00"}:00`,
          assignedMemberId: input.assignedMemberId,
        },
        session.memberId,
      );
      return {
        data: { id: task.id, title: task.title, dueAt: task.dueAt, assignedMemberId: task.assignedMemberId },
        summary: `Added the task ${quoted(task.title)}`,
      };
    },
  }),
  tool({
    name: "complete_task",
    title: "Finish a task",
    description: "Marks a task done, or not done again.",
    needs: ["tasks:write"],
    kind: "change",
    input: z.object({ taskId: id, done: z.boolean().default(true) }),
    run: async (_session, { taskId, done }) => {
      const task = await updateTask(taskId, { completedAt: done ? new Date().toISOString() : null });
      return {
        data: { id: task.id, title: task.title, completedAt: task.completedAt },
        summary: `Marked the task ${quoted(task.title)} ${done ? "done" : "not done"}`,
      };
    },
  }),
  tool({
    name: "plan_meal",
    title: "Plan a meal",
    description:
      "Puts a recipe, or something without one such as \"Pizza out\", on the meal plan. Doesn't replace what is already " +
      "there. Tell the person about any avoidanceFlags in the answer.",
    needs: ["meals:write"],
    kind: "change",
    input: z.object({
      date,
      mealSlot: z.enum(MEAL_SLOTS).default("dinner"),
      recipeId: id.optional(),
      name: label.optional().describe("For a meal without a recipe. Give this or recipeId, not both"),
    }),
    run: async (session, input) => {
      if (Boolean(input.recipeId) === Boolean(input.name)) throw invalidError("Give either recipeId or name");
      // Before the plan is made, so a wrong id leaves nothing behind.
      if (input.recipeId) await getRecipeDetail(input.recipeId);
      const weekStart = mondayOf(input.date);
      const plan = await getOrCreateMealPlan(weekStart, session.userId);
      const dayOfWeek = (new Date(`${input.date}T00:00:00Z`).getUTCDay() + 6) % 7;
      const placement = { dayOfWeek, mealSlot: input.mealSlot };
      const { id: entryId } = await addMealPlanEntry(
        plan.id,
        input.recipeId
          ? { ...placement, entryKind: "recipe", recipeId: input.recipeId }
          : { ...placement, entryKind: "freeform", freeformLabel: input.name },
      );
      const saved = (await findMealPlan(weekStart))!.entries.find((entry) => entry.id === entryId)!;
      const meal = await describeMeal(weekStart, saved);
      return { data: meal, summary: `Planned ${quoted(meal.name)} for ${input.mealSlot} on ${input.date}` };
    },
  }),
  tool({
    name: "add_recipe",
    title: "Add a recipe",
    description:
      "Saves a recipe, for example one you read on a web page (give its address as sourceUrl). Ingredients are matched to " +
      "the family's ingredient catalog by exact name, because the catalog is how the app warns about allergies. If any " +
      "can't be matched, nothing is saved and you get them back with similar catalog items. Then call again with the " +
      "right catalogId for each. Only pick one that is the same food: ask the person if unsure. Set " +
      "saveWithoutUnmatched to save anyway: the rest are written under the steps, and the app can't warn about them.",
    needs: ["recipes:write"],
    kind: "change",
    input: z.object({
      name: label,
      description: text.optional(),
      instructions: text.describe("One step per line, in your own words"),
      sourceUrl: z
        .url({ protocol: /^https?$/ })
        .max(2000)
        .optional(),
      servings: z.number().int().min(1).max(100).default(4),
      prepMinutes: z.number().int().min(0).max(10_000).optional(),
      cookMinutes: z.number().int().min(0).max(10_000).optional(),
      complexity: z.number().int().min(1).max(5).optional().describe("1 is easy, 5 is a project"),
      kidFriendly: z.boolean().default(true),
      cuisine: z.string().trim().max(100).optional(),
      foodGroups: z.array(z.enum(FOOD_GROUPS)).default([]),
      tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
      ingredients: z
        .array(
          z.object({
            name: label.describe("The food alone, such as \"onion\""),
            catalogId: id.optional(),
            quantity: z.string().trim().max(100).optional().describe("Such as \"2 cups\""),
            optional: z.boolean().default(false),
          }),
        )
        .min(1)
        .max(100),
      saveWithoutUnmatched: z.boolean().default(false),
    }),
    run: async (session, input) => {
      const matched = await Promise.all(
        input.ingredients.map(async (ingredient) => ({
          ...ingredient,
          catalogId: ingredient.catalogId ?? (await findCatalogMatch(ingredient.name, { stripNotes: false }))?.id,
        })),
      );
      const unmatched = matched.filter((ingredient) => !ingredient.catalogId);
      if (unmatched.length > 0 && !input.saveWithoutUnmatched) {
        return {
          data: {
            saved: false,
            unmatchedIngredients: await Promise.all(
              unmatched.map(async ({ name, quantity }) => ({
                name,
                quantity: quantity ?? null,
                similar: (await suggestCatalogItems(name)).map((item) => ({ catalogId: item.id, name: item.name })),
              })),
            ),
          },
        };
      }

      const leftOut = unmatched.map(({ name, quantity }) => (quantity ? `${quantity} ${name}` : name));
      const recipe = await createRecipe(
        {
          name: input.name,
          description: input.description ?? null,
          instructions:
            leftOut.length > 0
              ? `${input.instructions}\n${NOT_IN_CATALOG}${leftOut.join(", ")}`
              : input.instructions,
          servings: input.servings,
          prepMinutes: input.prepMinutes ?? null,
          cookMinutes: input.cookMinutes ?? null,
          complexity: input.complexity ?? null,
          kidFriendly: input.kidFriendly ? 1 : 0,
          cuisine: input.cuisine || null,
          foodGroups: input.foodGroups,
          tags: input.tags,
          source: input.sourceUrl ?? "ai",
          ingredients: matched
            .filter((ingredient) => ingredient.catalogId)
            .map(({ catalogId, quantity, optional }) => ({ catalogId, quantity: quantity ?? null, optional })),
        },
        session.memberId,
      );
      return {
        data: {
          saved: true,
          recipeId: recipe.id,
          name: recipe.name,
          avoidanceFlags: recipe.avoidanceFlags ?? [],
          // What each one was saved as, so a wrong catalogId shows.
          ingredients: (await getRecipeDetail(recipe.id)).ingredients?.map(({ name, quantity }) => ({ name, quantity })),
          unmatchedIngredients: unmatched.map(({ name }) => name),
        },
        summary: `Added the recipe ${quoted(recipe.name)}`,
      };
    },
  }),
  tool({
    name: "complete_chore",
    title: "Mark a chore done",
    description:
      "Marks a chore done today by a family member, who earns its points or money. It must be due and theirs, or anyone's: " +
      "see get_chores. Only do this when someone says it is done.",
    needs: ["chores:write"],
    kind: "change",
    input: z.object({ choreId: id, memberId: id }),
    run: async (_session, { choreId, memberId }) => {
      const memberName = await requireMember(memberId);
      // Only what the board offers this person: a reward for a chore that is someone else's or isn't due is a mistake.
      const onBoard = (await getChoreBoard()).filter((item) => item.chore.id === choreId);
      const theirs = onBoard.find((item) => item.memberId === memberId || item.memberId === null);
      if (theirs?.done) throw invalidError("This chore is already done");
      if (!theirs?.due) throw invalidError(`This chore isn't ${memberName}'s to do today`);
      const completion = await completeChore(choreId, { memberId }, {
        oncePerDay: theirs.memberId === null ? "anyone" : "member",
      });
      const chore = theirs.chore.name;
      return {
        data: {
          chore,
          completedOn: completion.completedOn,
          rewardType: completion.rewardType,
          rewardAmount: completion.rewardAmount,
        },
        summary: `Marked ${quoted(chore)} done for ${memberName}`,
      };
    },
  }),

  // Deleting: off unless the connection allows it, and only in areas it can change
  tool({
    name: "delete_list_item",
    title: "Delete a list item",
    description: "Removes an item from one of the family's lists for good. To mark it bought, tick it instead.",
    needs: ["lists:write", "delete"],
    kind: "delete",
    input: z.object({ listId: id, itemId: id }),
    run: async (_session, { listId, itemId }) => {
      const item = await deleteListItem(listId, itemId);
      return { data: { deleted: item.label }, summary: `Deleted ${quoted(item.label)} from a list` };
    },
  }),
  tool({
    name: "delete_list",
    title: "Delete a list",
    description: "Deletes a list and everything on it for good.",
    needs: ["lists:write", "delete"],
    kind: "delete",
    input: z.object({ listId: id }),
    run: async (_session, { listId }) => {
      const list = await deleteList(listId);
      return { data: { deleted: list.name }, summary: `Deleted the list ${quoted(list.name)}` };
    },
  }),
  tool({
    name: "delete_task",
    title: "Delete a task",
    description: "Deletes a task for good. To finish it, use complete_task instead.",
    needs: ["tasks:write", "delete"],
    kind: "delete",
    input: z.object({ taskId: id }),
    run: async (_session, { taskId }) => {
      const task = await deleteTask(taskId);
      return { data: { deleted: task.title }, summary: `Deleted the task ${quoted(task.title)}` };
    },
  }),
  tool({
    name: "remove_planned_meal",
    title: "Remove a planned meal",
    description: "Takes a meal off the meal plan. Uses entryId from get_meal_plan. The recipe stays.",
    needs: ["meals:write", "delete"],
    kind: "delete",
    input: z.object({ entryId: id }),
    run: async (session, { entryId }) => {
      const [planned] = await db
        .select({ recipeName: recipes.name, label: mealPlanEntries.freeformLabel })
        .from(mealPlanEntries)
        .leftJoin(recipes, eq(mealPlanEntries.recipeId, recipes.id))
        .where(eq(mealPlanEntries.id, entryId));
      await deleteMealPlanEntry(entryId, session.userId);
      const name = planned?.recipeName ?? planned?.label ?? "Leftovers";
      return { data: { removed: name }, summary: `Took ${quoted(name)} off the meal plan` };
    },
  }),
  tool({
    name: "delete_recipe",
    title: "Delete a recipe",
    description: "Deletes a recipe and its ratings for good. Planned meals that used it lose their recipe.",
    needs: ["recipes:write", "delete"],
    kind: "delete",
    input: z.object({ recipeId: id }),
    run: async (_session, { recipeId }) => {
      const recipe = await deleteRecipe(recipeId);
      return { data: { deleted: recipe.name }, summary: `Deleted the recipe ${quoted(recipe.name)}` };
    },
  }),
];
