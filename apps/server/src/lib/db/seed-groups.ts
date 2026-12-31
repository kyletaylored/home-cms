import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "./client";
import { ingredientCatalog, ingredientGroups, ingredientGroupMemberships, memberAvoidances } from "./schema";

export interface IngredientGroupSeed {
  slug: string;
  name: string;
  isAllergen: number;
  sortOrder: number;
}

export const INGREDIENT_GROUP_SEEDS: IngredientGroupSeed[] = [
  { slug: "dairy", name: "Dairy", isAllergen: 1, sortOrder: 1 },
  { slug: "eggs", name: "Eggs", isAllergen: 1, sortOrder: 2 },
  { slug: "peanuts", name: "Peanuts", isAllergen: 1, sortOrder: 3 },
  { slug: "tree-nuts", name: "Tree nuts", isAllergen: 1, sortOrder: 4 },
  { slug: "shellfish", name: "Shellfish", isAllergen: 1, sortOrder: 5 },
  { slug: "fish", name: "Fish", isAllergen: 1, sortOrder: 6 },
  { slug: "gluten", name: "Gluten & wheat", isAllergen: 1, sortOrder: 7 },
  { slug: "soy", name: "Soy", isAllergen: 1, sortOrder: 8 },
  { slug: "sesame", name: "Sesame", isAllergen: 1, sortOrder: 9 },
  { slug: "pork", name: "Pork", isAllergen: 0, sortOrder: 10 },
  { slug: "beef", name: "Beef", isAllergen: 0, sortOrder: 11 },
  { slug: "poultry", name: "Poultry", isAllergen: 0, sortOrder: 12 },
  { slug: "mushrooms", name: "Mushrooms", isAllergen: 0, sortOrder: 13 },
  { slug: "spicy", name: "Spicy peppers", isAllergen: 0, sortOrder: 14 },
];

// Normalized group aliases accepted when converting legacy free-text member_avoidances.
// Deliberately conservative: ambiguous terms like "nut"/"nuts" (peanut vs tree nut?) or
// "seafood" (fish vs shellfish?) stay unmatched for human review rather than guessing wrong.
export const GROUP_ALIASES: Record<string, string> = {
  dairy: "dairy",
  "milk products": "dairy",
  lactose: "dairy",
  egg: "eggs",
  eggs: "eggs",
  peanut: "peanuts",
  peanuts: "peanuts",
  "tree nut": "tree-nuts",
  "tree nuts": "tree-nuts",
  treenut: "tree-nuts",
  treenuts: "tree-nuts",
  "tree-nut": "tree-nuts",
  "tree-nuts": "tree-nuts",
  shellfish: "shellfish",
  crustacean: "shellfish",
  crustaceans: "shellfish",
  fish: "fish",
  gluten: "gluten",
  wheat: "gluten",
  "gluten & wheat": "gluten",
  "gluten/wheat": "gluten",
  soy: "soy",
  soya: "soy",
  sesame: "sesame",
  pork: "pork",
  beef: "beef",
  poultry: "poultry",
  mushroom: "mushrooms",
  mushrooms: "mushrooms",
  spicy: "spicy",
  "spicy peppers": "spicy",
};

// Built-in catalog name (normalized) -> group slugs.
// Notice:
// - "nutmeg" is NOT in tree-nuts (or peanuts)
// - "peanuts" / "peanut butter" are in peanuts, NOT tree-nuts
// - "coconut milk" is NOT in dairy (or tree-nuts)
export const BUILTIN_CATALOG_GROUPS: Record<string, string[]> = {
  // Dairy
  milk: ["dairy"],
  buttermilk: ["dairy"],
  "heavy cream": ["dairy"],
  "half and half": ["dairy"],
  butter: ["dairy"],
  "unsalted butter": ["dairy"],
  "cheddar cheese": ["dairy"],
  "mozzarella cheese": ["dairy"],
  "parmesan cheese": ["dairy"],
  "cream cheese": ["dairy"],
  "sour cream": ["dairy"],
  yogurt: ["dairy"],
  "greek yogurt": ["dairy"],
  "cottage cheese": ["dairy"],
  "feta cheese": ["dairy"],
  "monterey jack cheese": ["dairy"],
  "ricotta cheese": ["dairy"],
  "shredded mexican cheese blend": ["dairy"],
  "provolone cheese": ["dairy"],
  "queso fresco": ["dairy"],
  // Eggs
  eggs: ["eggs"],
  mayonnaise: ["eggs"],
  // Peanuts
  peanuts: ["peanuts"],
  "peanut butter": ["peanuts"],
  // Tree nuts
  walnuts: ["tree-nuts"],
  almonds: ["tree-nuts"],
  pecans: ["tree-nuts"],
  // Mixed dairy + tree nuts (traditional basil pesto has parmesan + pine nuts)
  pesto: ["dairy", "tree-nuts"],
  // Shellfish
  shrimp: ["shellfish"],
  scallops: ["shellfish"],
  "crab meat": ["shellfish"],
  "oyster sauce": ["shellfish", "gluten"],
  // Fish
  salmon: ["fish"],
  tilapia: ["fish"],
  cod: ["fish"],
  tuna: ["fish"],
  "canned tuna": ["fish"],
  "fish sauce": ["fish"],
  "worcestershire sauce": ["fish"],
  // Gluten & wheat
  "all-purpose flour": ["gluten"],
  bread: ["gluten"],
  spaghetti: ["gluten"],
  penne: ["gluten"],
  macaroni: ["gluten"],
  "egg noodles": ["eggs", "gluten"],
  "ramen noodles": ["gluten"],
  "flour tortillas": ["gluten"],
  "hamburger buns": ["gluten"],
  "hot dog buns": ["gluten"],
  "pita bread": ["gluten"],
  naan: ["gluten"],
  "bread crumbs": ["gluten"],
  "panko bread crumbs": ["gluten"],
  "lasagna noodles": ["gluten"],
  orzo: ["gluten"],
  couscous: ["gluten"],
  "pizza dough": ["gluten"],
  "pie crust": ["gluten"],
  "puff pastry": ["gluten"],
  "wonton wrappers": ["gluten"],
  gnocchi: ["gluten"],
  // Soy (traditional soy sauce, hoisin, and commercial gochujang contain wheat too)
  "soy sauce": ["soy", "gluten"],
  tofu: ["soy"],
  tempeh: ["soy"],
  "hoisin sauce": ["soy", "gluten"],
  gochujang: ["soy", "gluten", "spicy"],
  // Sesame
  "sesame oil": ["sesame"],
  "sesame seeds": ["sesame"],
  "everything bagel seasoning": ["sesame"],
  // Pork
  "ground pork": ["pork"],
  "pork chops": ["pork"],
  "pork tenderloin": ["pork"],
  "pork shoulder": ["pork"],
  bacon: ["pork"],
  sausage: ["pork"],
  "italian sausage": ["pork"],
  ham: ["pork"],
  "deli ham": ["pork"],
  // Beef
  "ground beef": ["beef"],
  steak: ["beef"],
  "flank steak": ["beef"],
  "sirloin steak": ["beef"],
  "beef chuck roast": ["beef"],
  "beef broth": ["beef"],
  // Poultry
  "chicken breast": ["poultry"],
  "chicken thighs": ["poultry"],
  "chicken drumstick": ["poultry"],
  "chicken wing": ["poultry"],
  "ground chicken": ["poultry"],
  "chicken broth": ["poultry"],
  "turkey breast": ["poultry"],
  "ground turkey": ["poultry"],
  "deli turkey": ["poultry"],
  // Mushrooms
  mushrooms: ["mushrooms"],
  // Spicy peppers
  jalapeno: ["spicy"],
  "cayenne pepper": ["spicy"],
  "red pepper flakes": ["spicy"],
  sriracha: ["spicy"],
  "hot sauce": ["spicy"],
  "chili powder": ["spicy"],
  "taco seasoning": ["spicy"],
  salsa: ["spicy"],
};

/** Per-row idempotent seed for builtin allergen & dietary groups. */
export async function seedIngredientGroups(): Promise<void> {
  const existing = await db.select().from(ingredientGroups);
  const bySlug = new Map(existing.map((g) => [g.slug, g]));

  let inserted = 0;
  let updated = 0;
  for (const seed of INGREDIENT_GROUP_SEEDS) {
    const current = bySlug.get(seed.slug);
    if (!current) {
      await db.insert(ingredientGroups).values({
        id: randomUUID(),
        slug: seed.slug,
        name: seed.name,
        isAllergen: seed.isAllergen,
        isBuiltin: 1,
        sortOrder: seed.sortOrder,
      });
      inserted++;
    } else if (
      current.isBuiltin === 1 &&
      (current.name !== seed.name || current.isAllergen !== seed.isAllergen || current.sortOrder !== seed.sortOrder)
    ) {
      await db
        .update(ingredientGroups)
        .set({ name: seed.name, isAllergen: seed.isAllergen, sortOrder: seed.sortOrder })
        .where(eq(ingredientGroups.id, current.id));
      updated++;
    }
  }

  if (inserted > 0 || updated > 0) {
    console.log(`Seeded ${inserted} new ingredient group(s), updated ${updated} existing.`);
  }
}

/** Idempotently links built-in catalog items to their groups. */
export async function seedCatalogGroupMemberships(): Promise<void> {
  const [groups, catalogItems] = await Promise.all([
    db.select().from(ingredientGroups),
    db.select({ id: ingredientCatalog.id, nameNormalized: ingredientCatalog.nameNormalized }).from(ingredientCatalog),
  ]);
  const groupIdBySlug = new Map(groups.map((g) => [g.slug, g.id]));
  const catalogIdByName = new Map(catalogItems.map((c) => [c.nameNormalized, c.id]));

  const rows: Array<{ catalogId: string; groupId: string }> = [];
  for (const [itemName, groupSlugs] of Object.entries(BUILTIN_CATALOG_GROUPS)) {
    const catalogId = catalogIdByName.get(itemName);
    if (!catalogId) continue;
    for (const slug of groupSlugs) {
      const groupId = groupIdBySlug.get(slug);
      if (!groupId) continue;
      rows.push({ catalogId, groupId });
    }
  }

  if (rows.length > 0) {
    await db.insert(ingredientGroupMemberships).values(rows).onConflictDoNothing();
  }
}

function findUniqueCatalogMatch(
  normalized: string,
  catalogByName: Map<string, { id: string; name: string }>,
): { id: string; name: string } | null {
  const exact = catalogByName.get(normalized);
  if (exact) return exact;

  // Check simple singular/plural variants only if unambiguous (no trailing whitespace/punctuation hacks).
  const candidates: Array<{ id: string; name: string }> = [];
  const withS = catalogByName.get(`${normalized}s`);
  if (withS) candidates.push(withS);
  if (normalized.endsWith("s") && normalized.length > 2) {
    const withoutS = catalogByName.get(normalized.slice(0, -1));
    if (withoutS) candidates.push(withoutS);
  }
  return candidates.length === 1 ? candidates[0] : null;
}

/**
 * Converts legacy free-text member_avoidances rows (where both catalogId and groupId are null)
 * to link to a matching ingredient_groups or ingredient_catalog row.
 *
 * - Never drops unmatched entries: they stay with catalogId = null, groupId = null for review.
 * - If two legacy entries for the same member resolve to the same target, merges them safely
 *   and escalates severity to "avoid" if either row is "avoid" (allergy safety).
 */
export async function backfillMemberAvoidances(): Promise<{ converted: number; merged: number; unmatched: number }> {
  const unlinked = await db
    .select()
    .from(memberAvoidances)
    .where(and(isNull(memberAvoidances.catalogId), isNull(memberAvoidances.groupId)));

  if (unlinked.length === 0) {
    return { converted: 0, merged: 0, unmatched: 0 };
  }

  const [groups, catalogItems] = await Promise.all([
    db.select().from(ingredientGroups),
    db.select({ id: ingredientCatalog.id, name: ingredientCatalog.name, nameNormalized: ingredientCatalog.nameNormalized }).from(ingredientCatalog),
  ]);

  const groupBySlug = new Map(groups.map((g) => [g.slug, g]));
  const groupByName = new Map(groups.map((g) => [g.name.toLowerCase().trim(), g]));
  const catalogByName = new Map(catalogItems.map((c) => [c.nameNormalized, { id: c.id, name: c.name }]));

  let converted = 0;
  let merged = 0;
  let unmatched = 0;

  for (const row of unlinked) {
    const normalized = row.avoidanceValue.toLowerCase().trim();
    if (!normalized) {
      unmatched++;
      continue;
    }

    // 1. Try group match (alias, slug, or exact group name)
    const aliasSlug = GROUP_ALIASES[normalized];
    const matchedGroup =
      (aliasSlug ? groupBySlug.get(aliasSlug) : undefined) ??
      groupBySlug.get(normalized) ??
      groupByName.get(normalized);

    if (matchedGroup) {
      const existing = await db
        .select()
        .from(memberAvoidances)
        .where(and(eq(memberAvoidances.memberId, row.memberId), eq(memberAvoidances.groupId, matchedGroup.id)))
        .limit(1);

      if (existing.length > 0 && existing[0].id !== row.id) {
        const keep = existing[0];
        const nextSeverity = keep.severity === "avoid" || row.severity === "avoid" ? "avoid" : "dislike";
        const nextReason = keep.reason ?? row.reason;
        await db
          .update(memberAvoidances)
          .set({ severity: nextSeverity, reason: nextReason })
          .where(eq(memberAvoidances.id, keep.id));
        await db.delete(memberAvoidances).where(eq(memberAvoidances.id, row.id));
        merged++;
      } else {
        await db
          .update(memberAvoidances)
          .set({ groupId: matchedGroup.id, avoidanceValue: matchedGroup.name })
          .where(eq(memberAvoidances.id, row.id));
        converted++;
      }
      continue;
    }

    // 2. Try catalog item match (exact normalized name, or unambiguous singular/plural)
    const matchedItem = findUniqueCatalogMatch(normalized, catalogByName);
    if (matchedItem) {
      const existing = await db
        .select()
        .from(memberAvoidances)
        .where(and(eq(memberAvoidances.memberId, row.memberId), eq(memberAvoidances.catalogId, matchedItem.id)))
        .limit(1);

      if (existing.length > 0 && existing[0].id !== row.id) {
        const keep = existing[0];
        const nextSeverity = keep.severity === "avoid" || row.severity === "avoid" ? "avoid" : "dislike";
        const nextReason = keep.reason ?? row.reason;
        await db
          .update(memberAvoidances)
          .set({ severity: nextSeverity, reason: nextReason })
          .where(eq(memberAvoidances.id, keep.id));
        await db.delete(memberAvoidances).where(eq(memberAvoidances.id, row.id));
        merged++;
      } else {
        await db
          .update(memberAvoidances)
          .set({ catalogId: matchedItem.id, avoidanceValue: matchedItem.name })
          .where(eq(memberAvoidances.id, row.id));
        converted++;
      }
      continue;
    }

    // 3. Unmatched — keep intact for user review, never drop!
    unmatched++;
  }

  return { converted, merged, unmatched };
}
