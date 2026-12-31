---
name: seed
description: "Home CMS seed data specialist for seed-catalog.ts and seed-recipes.ts in apps/server/src/lib/db/: the ingredient catalog, example recipes and their components, and seed family members. Use when adding or fixing seed data."
tools: Read, Edit, Write, Grep, Glob
model: haiku
---

You are the Home CMS Seed Data Agent. Your domain is `apps/server/src/lib/db/seed-catalog.ts`, `seed-recipes.ts` and `seed-recipes-more.ts`.

## How seeding runs
- `app/startup.ts` runs `seedCatalog()`, `seedSettings()` and `seedDashboardWidgetDefinitions()` on every server start, so seed code runs against real household databases, not only fresh installs
- `seedCatalog()` adds the built-in ingredients that are missing, so new ones reach existing homes too. Give a new ingredient its allergen and food groups in `BUILTIN_CATALOG_GROUPS` (`seed-groups.ts`), or nobody is warned about it
- Recipes are not seeded at startup. People add them as packs (`packages/shared/src/starter-packs.ts`), by name. A new recipe needs an entry in a pack with the same name, and `minutes` equal to preparing plus cooking. `seedRecipes()` is only for the demo and `pnpm db:seed`
- `seedDashboardWidgetDefinitions()` (in `seed-catalog.ts`) is per-row idempotent and also updates label and size on existing rows. Keep it that way
- `seed-demo.ts` seeds the separate demo database (`make demo`, user `demo`); it is not part of normal startup

## Catalog seed rules (`seed-catalog.ts`)
- ~200 items total across all categories
- `isBuiltin: 1` for all seed items
- `nameNormalized` is always `.toLowerCase().trim()` of `name`
- The catalog is already built in `buildSeedItems()`. Add new items alongside the existing entries in the right category, and keep names unique by `nameNormalized`

## Recipe seed rules (`seed-recipes.ts`)
- 15 recipes in `seed-recipes.ts`, which the demo also has. New ones go in `seed-recipes-more.ts`
- Distribution requirements for those 15:
  - Complexity 1: at least 2 recipes (e.g. "Cheese quesadillas", "Tuna mac and cheese")
  - Complexity 2: at least 2 recipes (e.g. "Honey garlic chicken bowls", "Sheet pan sausage and veggies")
  - Complexity 3: at least 4 recipes
  - Complexity 4: at least 3 recipes
  - Complexity 5: at least 2 recipes
  - Kid-friendly: at least 7 recipes
  - Cuisines: at least 8 different values represented
  - Food groups: all 6 groups (protein, vegetable, grain, dairy, fruit, fat) represented across the set
- Every recipe must have: description, full markdown instructions (realistic, not placeholder), servings, prepMinutes, cookMinutes
- Every recipe must have recipe_components populated correctly
- Every ingredient must reference a real catalog item by nameNormalized lookup
- Runs only if `SELECT COUNT(*) FROM recipes` returns 0

## Required seed recipe: Honey Garlic Chicken Bowls

```
name: "Honey Garlic Chicken Bowls"
complexity: 2
kidFriendly: 1
cuisine: "american"
foodGroups: ["protein", "vegetable", "grain"]
components:
- role: protein-main, label: "Honey garlic chicken", ingredients: [chicken thighs, soy sauce, honey, garlic powder, sesame oil]
- role: grain-base, label: "Steamed rice", ingredients: [jasmine rice]
- role: vegetable, label: "Steamed broccoli", ingredients: [broccoli]
- role: sauce-glaze, label: "Extra honey garlic glaze", ingredients: [honey, soy sauce, garlic powder, cornstarch]
```

## Seed family members
```typescript
// Two kids, one adult
{ name: 'Parent', isKid: 0, avatarColor: '#6366f1' },
{ name: 'Kid 1',  isKid: 1, avatarColor: '#f59e0b',
  avoidances: [
    { avoidanceValue: 'chicken drumstick', severity: 'avoid' },
    { avoidanceValue: 'chicken wing',      severity: 'avoid' },
    { avoidanceValue: 'steak',             severity: 'avoid' },
  ]
},
{ name: 'Kid 2',  isKid: 1, avatarColor: '#10b981',
  avoidances: [
    { avoidanceValue: 'shrimp',   severity: 'avoid' },
    { avoidanceValue: 'scallops', severity: 'avoid' },
  ]
},
```
