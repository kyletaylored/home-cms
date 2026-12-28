import { asc, inArray, like, sql } from "drizzle-orm";
import type { CatalogItem } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { ingredientCatalog } from "@/lib/db/schema";

export interface CatalogLookupOptions {
  stripNotes?: boolean;
}

export function normalizeForCatalogLookup(
  name: string,
  options: CatalogLookupOptions = {},
): string {
  const stripNotes = options.stripNotes ?? true;
  const base = stripNotes
    ? name
        // Strip trailing parenthetical or comma-separated preparation notes for matching.
        .replace(/\([^()]*\)/g, " ") // not [^)]*: many unclosed "(" would take quadratic time
        .split(",", 1)[0]!
    : name;
  return base.toLowerCase().replace(/\s+/g, " ").trim();
}

export function toCatalogItem(row: typeof ingredientCatalog.$inferSelect): CatalogItem {
  return {
    id: row.id,
    name: row.name,
    nameNormalized: row.nameNormalized,
    category: row.category,
    isBuiltin: row.isBuiltin ?? 0,
  };
}

/** The name itself, then simple singular and plural forms: the catalog has "eggs" and "onion". */
export function nameVariants(name: string): string[] {
  const variants = [name, `${name}s`, `${name}es`];
  if (name.endsWith("ies")) variants.push(`${name.slice(0, -3)}y`);
  if (name.endsWith("y")) variants.push(`${name.slice(0, -1)}ies`);
  if (name.endsWith("es")) variants.push(name.slice(0, -2));
  if (name.endsWith("s")) variants.push(name.slice(0, -1));
  return variants;
}

/**
 * Whole names only. A partial match ("cream" to "sour cream", or "milk" to "almond milk") would
 * look right in the form and could hide something a family member avoids, so anything else goes
 * to the form's list of ingredients to pick by hand.
 */
export async function findCatalogMatch(
  name: string,
  options: CatalogLookupOptions = {},
): Promise<CatalogItem | null> {
  const normalized = normalizeForCatalogLookup(name, options);
  if (!normalized) return null;

  const variants = nameVariants(normalized);
  const rows = await db
    .select()
    .from(ingredientCatalog)
    .where(inArray(ingredientCatalog.nameNormalized, variants));
  rows.sort((a, b) => variants.indexOf(a.nameNormalized) - variants.indexOf(b.nameNormalized));
  return rows[0] ? toCatalogItem(rows[0]) : null;
}

/** Catalog items that share the name's last word ("large shrimp": "Shrimp"), for a person or an assistant to pick from. */
export async function suggestCatalogItems(name: string, limit = 5): Promise<{ id: string; name: string }[]> {
  const words = normalizeForCatalogLookup(name).split(" ");
  const last = words.at(-1)?.replace(/[%_]/g, "");
  if (!last || last.length < 3) return [];
  const stem = last.length > 4 ? last.replace(/(es|s)$/, "") : last;
  return db
    .select({ id: ingredientCatalog.id, name: ingredientCatalog.name })
    .from(ingredientCatalog)
    .where(like(ingredientCatalog.nameNormalized, `%${stem}%`))
    .orderBy(asc(sql`length(${ingredientCatalog.nameNormalized})`))
    .limit(limit);
}
