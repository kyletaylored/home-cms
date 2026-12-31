import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { eq } from "drizzle-orm";
import { db } from "./client";
import { ingredientCatalog, dashboardWidgetDefinitions } from "./schema";
import { seedIngredientGroups, seedCatalogGroupMemberships } from "./seed-groups";
import type { IngredientCategory } from "@home-cms/shared";

// The full widget catalog — every widget type a member can add to their
// dashboard. DEFAULT_DASHBOARD_WIDGET_IDS below (not this whole list) is
// what a brand-new member's layout is auto-provisioned with; the rest are
// available through the dashboard's "Add widget" picker.
export const DASHBOARD_WIDGET_DEFINITIONS = [
  { id: "calendar_summary", label: "Today & Upcoming", defaultWidthCols: 2, defaultHeightRows: 2 },
  { id: "upcoming_chores", label: "Chores Due Today", defaultWidthCols: 1, defaultHeightRows: 1 },
  { id: "clock", label: "Clock", defaultWidthCols: 1, defaultHeightRows: 1 },
  { id: "weather", label: "Weather", defaultWidthCols: 1, defaultHeightRows: 1 },
  { id: "meal_preview", label: "Today's Meals", defaultWidthCols: 1, defaultHeightRows: 2 },
  { id: "family_balances", label: "Family Balances", defaultWidthCols: 2, defaultHeightRows: 2 },
  { id: "calendar_month", label: "Month Calendar", defaultWidthCols: 2, defaultHeightRows: 2 },
  { id: "member_schedule", label: "Today by Person", defaultWidthCols: 4, defaultHeightRows: 2 },
  { id: "tasks_today", label: "Tasks", defaultWidthCols: 1, defaultHeightRows: 2 },
  { id: "list_preview", label: "List", defaultWidthCols: 1, defaultHeightRows: 2 },
  { id: "birthdays", label: "Upcoming Birthdays", defaultWidthCols: 1, defaultHeightRows: 2 },
  { id: "leaderboard", label: "Rewards Leaderboard", defaultWidthCols: 1, defaultHeightRows: 2 },
  { id: "poll", label: "Poll", defaultWidthCols: 1, defaultHeightRows: 3 },
  { id: "nutrition", label: "Nutrition", defaultWidthCols: 1, defaultHeightRows: 2 },
] as const;

// New members' auto-provisioned starting layout (lib/dashboard/
// provisionDefaultLayout.ts) — a subset of the full catalog above.
export const DEFAULT_DASHBOARD_WIDGET_IDS = ["calendar_summary", "upcoming_chores", "clock", "weather"] as const;

interface CatalogSeedItem {
  name: string;
  category: IngredientCategory;
}

const PROTEIN: string[] = [
  "chicken breast",
  "chicken thighs",
  "chicken drumstick",
  "chicken wing",
  "ground beef",
  "ground turkey",
  "ground pork",
  "ground chicken",
  "steak",
  "flank steak",
  "sirloin steak",
  "beef chuck roast",
  "pork chops",
  "pork tenderloin",
  "pork shoulder",
  "bacon",
  "sausage",
  "italian sausage",
  "ham",
  "shrimp",
  "scallops",
  "salmon",
  "tilapia",
  "cod",
  "tuna",
  "canned tuna",
  "crab meat",
  "tofu",
  "tempeh",
  "eggs",
  "black beans",
  "kidney beans",
  "chickpeas",
  "lentils",
  "pinto beans",
  "ground lamb",
  "turkey breast",
  "deli turkey",
  "deli ham",
];

const GRAIN: string[] = [
  "jasmine rice",
  "basmati rice",
  "white rice",
  "brown rice",
  "quinoa",
  "couscous",
  "spaghetti",
  "penne",
  "macaroni",
  "egg noodles",
  "rice noodles",
  "ramen noodles",
  "flour tortillas",
  "corn tortillas",
  "bread",
  "hamburger buns",
  "hot dog buns",
  "pita bread",
  "naan",
  "bread crumbs",
  "panko bread crumbs",
  "oats",
  "cornmeal",
  "all-purpose flour",
  "lasagna noodles",
  "orzo",
];

const DAIRY: string[] = [
  "milk",
  "buttermilk",
  "heavy cream",
  "half and half",
  "butter",
  "unsalted butter",
  "cheddar cheese",
  "mozzarella cheese",
  "parmesan cheese",
  "cream cheese",
  "sour cream",
  "yogurt",
  "greek yogurt",
  "cottage cheese",
  "feta cheese",
  "monterey jack cheese",
  "ricotta cheese",
  "shredded mexican cheese blend",
  "provolone cheese",
];

const FRESH: string[] = [
  "broccoli",
  "carrots",
  "celery",
  "onion",
  "red onion",
  "yellow onion",
  "green onion",
  "garlic",
  "ginger",
  "bell pepper",
  "red bell pepper",
  "jalapeno",
  "tomato",
  "cherry tomatoes",
  "cucumber",
  "zucchini",
  "yellow squash",
  "spinach",
  "kale",
  "romaine lettuce",
  "iceberg lettuce",
  "mixed greens",
  "cabbage",
  "napa cabbage",
  "mushrooms",
  "potatoes",
  "sweet potatoes",
  "russet potatoes",
  "cauliflower",
  "asparagus",
  "green beans",
  "snap peas",
  "corn on the cob",
  "bean sprouts",
  "avocado",
  "lime",
  "lemon",
  "cilantro",
  "parsley",
  "basil",
  "mint",
  "scallions",
  "apples",
  "bananas",
  "strawberries",
  "blueberries",
  "grapes",
  "oranges",
  "pineapple",
  "mango",
];

const PANTRY: string[] = [
  "olive oil",
  "vegetable oil",
  "sesame oil",
  "canola oil",
  "soy sauce",
  "honey",
  "maple syrup",
  "brown sugar",
  "white sugar",
  "cornstarch",
  "baking powder",
  "baking soda",
  "vanilla extract",
  "peanut butter",
  "tomato sauce",
  "tomato paste",
  "diced tomatoes",
  "crushed tomatoes",
  "chicken broth",
  "beef broth",
  "vegetable broth",
  "coconut milk",
  "vinegar",
  "rice vinegar",
  "balsamic vinegar",
  "apple cider vinegar",
  "mayonnaise",
  "mustard",
  "dijon mustard",
  "ketchup",
  "hot sauce",
  "salsa",
  "worcestershire sauce",
  "hoisin sauce",
  "oyster sauce",
  "fish sauce",
  "sriracha",
  "bbq sauce",
  "pasta sauce",
  "pesto",
  "salad dressing",
  "gochujang",
  "kalamata olives",
  "raisins",
  "walnuts",
  "almonds",
  "pecans",
  "sesame seeds",
  "peanuts",
  "tortilla chips",
  "canned corn",
  "frozen peas",
  "frozen corn",
  "frozen mixed vegetables",
];

const SPICE: string[] = [
  "salt",
  "black pepper",
  "garlic powder",
  "onion powder",
  "paprika",
  "smoked paprika",
  "cumin",
  "chili powder",
  "cayenne pepper",
  "red pepper flakes",
  "oregano",
  "dried basil",
  "thyme",
  "rosemary",
  "bay leaves",
  "cinnamon",
  "nutmeg",
  "ground ginger",
  "curry powder",
  "garam masala",
  "turmeric",
  "italian seasoning",
  "taco seasoning",
  "everything bagel seasoning",
  "five spice powder",
  "coriander",
  "mustard powder",
  "dried dill",
];

const OTHER: string[] = [
  "pizza dough",
  "pie crust",
  "puff pastry",
  "wonton wrappers",
  "gnocchi",
  "salsa verde",
  "queso fresco",
  "kimchi",
  "seaweed sheets (nori)",
  "sushi rice vinegar blend",
];

const CATEGORY_LISTS: Array<[IngredientCategory, string[]]> = [
  ["protein", PROTEIN],
  ["grain", GRAIN],
  ["dairy", DAIRY],
  ["fresh", FRESH],
  ["pantry", PANTRY],
  ["spice", SPICE],
  ["other", OTHER],
];

function buildSeedItems(): CatalogSeedItem[] {
  const items: CatalogSeedItem[] = [];
  const seen = new Set<string>();
  for (const [category, names] of CATEGORY_LISTS) {
    for (const name of names) {
      const normalized = name.toLowerCase().trim();
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      items.push({ name, category });
    }
  }
  return items;
}

export async function seedCatalog() {
  // Only what's missing, so a home that already has a catalog also gets ingredients added in a later version.
  const existing = await db.select({ name: ingredientCatalog.nameNormalized }).from(ingredientCatalog);
  const have = new Set(existing.map((row) => row.name));
  const missing = buildSeedItems()
    .map((item) => ({ ...item, nameNormalized: item.name.toLowerCase().trim() }))
    .filter((item) => !have.has(item.nameNormalized));
  if (missing.length > 0) {
    await db
      .insert(ingredientCatalog)
      .values(missing.map((item) => ({ id: randomUUID(), ...item, isBuiltin: 1 })))
      .onConflictDoNothing();
  }
  console.log(missing.length > 0 ? `Seeded ${missing.length} ingredient catalog items.` : "Ingredient catalog already seeded, skipping.");

  await seedIngredientGroups();
  await seedCatalogGroupMemberships();
}

// Per-row idempotent (not "skip if any row exists") so that adding a new
// widget type to the catalog later — like meal_preview/family_balances —
// actually reaches already-seeded installs the next time this runs, rather
// than being silently skipped forever because the table wasn't empty.
// Also backfills label/width/height on existing rows, since those are
// catalog metadata (not user data) and should track code changes — e.g.
// this file widening calendar_summary from 2x1 to 2x2 for react-grid-layout.
export async function seedDashboardWidgetDefinitions() {
  const existing = await db.select().from(dashboardWidgetDefinitions);
  const existingById = new Map(existing.map((row) => [row.id, row]));

  let inserted = 0;
  let updated = 0;
  for (const widget of DASHBOARD_WIDGET_DEFINITIONS) {
    const current = existingById.get(widget.id);
    if (!current) {
      await db.insert(dashboardWidgetDefinitions).values(widget);
      inserted++;
      continue;
    }
    if (
      current.label !== widget.label ||
      current.defaultWidthCols !== widget.defaultWidthCols ||
      current.defaultHeightRows !== widget.defaultHeightRows
    ) {
      await db
        .update(dashboardWidgetDefinitions)
        .set({
          label: widget.label,
          defaultWidthCols: widget.defaultWidthCols,
          defaultHeightRows: widget.defaultHeightRows,
        })
        .where(eq(dashboardWidgetDefinitions.id, widget.id));
      updated++;
    }
  }

  if (inserted > 0 || updated > 0) {
    console.log(`Seeded ${inserted} new dashboard widget definition(s), updated ${updated} existing.`);
  } else {
    console.log("Dashboard widget definitions already seeded, skipping.");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  seedCatalog().then(() => process.exit(0));
}
