import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  ingredients,
  ingredientCatalog,
  ingredientGroups,
  ingredientGroupMemberships,
  memberAvoidances,
  familyMembers,
} from "@/lib/db/schema";
import type { AvoidanceFlag } from "@home-cms/shared";

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Legacy fallback for unlinked text entries (catalogId === null && groupId === null)
 * that haven't been reviewed/converted yet. Uses whole-word boundaries so e.g. "nut"
 * does not falsely flag "nutmeg" while still keeping unreviewed entries visible.
 */
function legacyWordMatch(ingredientNormalized: string, needleRaw: string): boolean {
  const needle = needleRaw.toLowerCase().trim();
  if (!needle) return false;
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(needle)}(?:$|[^a-z0-9])`, "i");
  return pattern.test(ingredientNormalized);
}

export async function getAvoidanceFlags(recipeId: string): Promise<AvoidanceFlag[]> {
  const recipeIngredients = await db
    .select({
      catalogId: ingredientCatalog.id,
      name: ingredientCatalog.name,
      nameNormalized: ingredientCatalog.nameNormalized,
    })
    .from(ingredients)
    .innerJoin(ingredientCatalog, eq(ingredients.catalogId, ingredientCatalog.id))
    .where(eq(ingredients.recipeId, recipeId));

  if (recipeIngredients.length === 0) return [];

  const recipeCatalogIds = [...new Set(recipeIngredients.map((i) => i.catalogId))];
  const recipeCatalogIdSet = new Set(recipeCatalogIds);
  const catalogNameById = new Map(recipeIngredients.map((i) => [i.catalogId, i.name]));

  // Which ingredient groups are present in this recipe via its catalog items
  const memberships = await db
    .select({
      catalogId: ingredientGroupMemberships.catalogId,
      groupId: ingredientGroupMemberships.groupId,
    })
    .from(ingredientGroupMemberships)
    .where(inArray(ingredientGroupMemberships.catalogId, recipeCatalogIds));

  const matchedIngredientsByGroup = new Map<string, string[]>();
  for (const m of memberships) {
    const name = catalogNameById.get(m.catalogId);
    if (!name) continue;
    const list = matchedIngredientsByGroup.get(m.groupId) ?? [];
    if (!list.includes(name)) list.push(name);
    matchedIngredientsByGroup.set(m.groupId, list);
  }

  const avoidances = await db
    .select({
      memberId: memberAvoidances.memberId,
      memberName: familyMembers.name,
      catalogId: memberAvoidances.catalogId,
      groupId: memberAvoidances.groupId,
      groupName: ingredientGroups.name,
      catalogName: ingredientCatalog.name,
      avoidanceValue: memberAvoidances.avoidanceValue,
      severity: memberAvoidances.severity,
    })
    .from(memberAvoidances)
    .innerJoin(familyMembers, eq(memberAvoidances.memberId, familyMembers.id))
    .leftJoin(ingredientGroups, eq(memberAvoidances.groupId, ingredientGroups.id))
    .leftJoin(ingredientCatalog, eq(memberAvoidances.catalogId, ingredientCatalog.id));

  const flags: AvoidanceFlag[] = [];
  const seen = new Set<string>();

  for (const avoidance of avoidances) {
    if (avoidance.groupId) {
      const matched = matchedIngredientsByGroup.get(avoidance.groupId);
      if (!matched || matched.length === 0) continue;

      const dedupeKey = `${avoidance.memberId}:group:${avoidance.groupId}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      flags.push({
        memberId: avoidance.memberId,
        memberName: avoidance.memberName,
        avoidanceValue: avoidance.groupName ?? avoidance.avoidanceValue,
        severity: avoidance.severity as "dislike" | "avoid",
        groupId: avoidance.groupId,
        catalogId: null,
        matchedIngredientName: matched.join(", "),
      });
      continue;
    }

    if (avoidance.catalogId) {
      if (!recipeCatalogIdSet.has(avoidance.catalogId)) continue;

      const dedupeKey = `${avoidance.memberId}:catalog:${avoidance.catalogId}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const name = avoidance.catalogName ?? catalogNameById.get(avoidance.catalogId) ?? avoidance.avoidanceValue;
      flags.push({
        memberId: avoidance.memberId,
        memberName: avoidance.memberName,
        avoidanceValue: name,
        severity: avoidance.severity as "dislike" | "avoid",
        catalogId: avoidance.catalogId,
        groupId: null,
        matchedIngredientName: name,
      });
      continue;
    }

    // Legacy unmatched text entry — keep active with whole-word boundary matching
    // until reviewed/linked so upgrading never silently drops an unreviewed allergy.
    const matched = recipeIngredients.filter((ing) =>
      legacyWordMatch(ing.nameNormalized, avoidance.avoidanceValue),
    );
    if (matched.length === 0) continue;

    const dedupeKey = `${avoidance.memberId}:legacy:${avoidance.avoidanceValue.toLowerCase().trim()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    flags.push({
      memberId: avoidance.memberId,
      memberName: avoidance.memberName,
      avoidanceValue: avoidance.avoidanceValue,
      severity: avoidance.severity as "dislike" | "avoid",
      catalogId: null,
      groupId: null,
      matchedIngredientName: [...new Set(matched.map((m) => m.name))].join(", "),
      unmatched: true,
    });
  }

  return flags;
}

export async function hasHardAvoidance(
  recipeId: string,
  kidOnly = false,
): Promise<boolean> {
  const flags = await getAvoidanceFlags(recipeId);
  if (!kidOnly) return flags.some((flag) => flag.severity === "avoid");

  const kids = await db
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .where(eq(familyMembers.isKid, 1));
  const kidIds = new Set(kids.map((k) => k.id));

  return flags.some(
    (flag) => flag.severity === "avoid" && kidIds.has(flag.memberId),
  );
}
