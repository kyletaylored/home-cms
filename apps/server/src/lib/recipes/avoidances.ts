import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Avoidance, CatalogItem, IngredientGroup } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import {
  ingredientCatalog,
  ingredientGroups,
  ingredientGroupMemberships,
  memberAvoidances,
} from "@/lib/db/schema";

export function formatAvoidanceRow(row: {
  id: string;
  memberId: string;
  avoidanceValue: string;
  reason: string | null;
  severity: string;
  catalogId: string | null;
  groupId: string | null;
  groupSlug: string | null;
  groupName: string | null;
  catalogName: string | null;
}): Avoidance {
  const displayValue = row.groupId
    ? (row.groupName ?? row.avoidanceValue)
    : row.catalogId
      ? (row.catalogName ?? row.avoidanceValue)
      : row.avoidanceValue;

  return {
    id: row.id,
    memberId: row.memberId,
    avoidanceValue: displayValue,
    reason: row.reason,
    severity: row.severity as "dislike" | "avoid",
    catalogId: row.catalogId,
    groupId: row.groupId,
    groupSlug: row.groupSlug,
    needsReview: row.catalogId === null && row.groupId === null,
  };
}

export async function getMemberAvoidances(memberId: string): Promise<Avoidance[]> {
  const rows = await db
    .select({
      id: memberAvoidances.id,
      memberId: memberAvoidances.memberId,
      avoidanceValue: memberAvoidances.avoidanceValue,
      reason: memberAvoidances.reason,
      severity: memberAvoidances.severity,
      catalogId: memberAvoidances.catalogId,
      groupId: memberAvoidances.groupId,
      groupSlug: ingredientGroups.slug,
      groupName: ingredientGroups.name,
      catalogName: ingredientCatalog.name,
    })
    .from(memberAvoidances)
    .leftJoin(ingredientGroups, eq(memberAvoidances.groupId, ingredientGroups.id))
    .leftJoin(ingredientCatalog, eq(memberAvoidances.catalogId, ingredientCatalog.id))
    .where(eq(memberAvoidances.memberId, memberId));

  return rows.map(formatAvoidanceRow);
}

export async function getAvoidanceById(avoidanceId: string): Promise<Avoidance | null> {
  const rows = await db
    .select({
      id: memberAvoidances.id,
      memberId: memberAvoidances.memberId,
      avoidanceValue: memberAvoidances.avoidanceValue,
      reason: memberAvoidances.reason,
      severity: memberAvoidances.severity,
      catalogId: memberAvoidances.catalogId,
      groupId: memberAvoidances.groupId,
      groupSlug: ingredientGroups.slug,
      groupName: ingredientGroups.name,
      catalogName: ingredientCatalog.name,
    })
    .from(memberAvoidances)
    .leftJoin(ingredientGroups, eq(memberAvoidances.groupId, ingredientGroups.id))
    .leftJoin(ingredientCatalog, eq(memberAvoidances.catalogId, ingredientCatalog.id))
    .where(eq(memberAvoidances.id, avoidanceId))
    .limit(1);

  return rows[0] ? formatAvoidanceRow(rows[0]) : null;
}

export async function listIngredientGroupsWithCounts(): Promise<IngredientGroup[]> {
  const rows = await db
    .select({
      id: ingredientGroups.id,
      slug: ingredientGroups.slug,
      name: ingredientGroups.name,
      isAllergen: ingredientGroups.isAllergen,
      isBuiltin: ingredientGroups.isBuiltin,
      sortOrder: ingredientGroups.sortOrder,
      ingredientCount: sql<number>`count(${ingredientGroupMemberships.catalogId})`,
    })
    .from(ingredientGroups)
    .leftJoin(ingredientGroupMemberships, eq(ingredientGroups.id, ingredientGroupMemberships.groupId))
    .groupBy(ingredientGroups.id)
    .orderBy(asc(ingredientGroups.sortOrder), asc(ingredientGroups.name));

  return rows.map((row) => ({
    ...row,
    ingredientCount: Number(row.ingredientCount),
  }));
}

export async function attachGroupsToCatalogItems(
  items: Array<{
    id: string;
    name: string;
    nameNormalized: string;
    category: string;
    isBuiltin: number | null;
  }>,
): Promise<CatalogItem[]> {
  if (items.length === 0) return [];

  const ids = items.map((i) => i.id);
  const rows = await db
    .select({
      catalogId: ingredientGroupMemberships.catalogId,
      id: ingredientGroups.id,
      slug: ingredientGroups.slug,
      name: ingredientGroups.name,
      isAllergen: ingredientGroups.isAllergen,
      isBuiltin: ingredientGroups.isBuiltin,
      sortOrder: ingredientGroups.sortOrder,
    })
    .from(ingredientGroupMemberships)
    .innerJoin(ingredientGroups, eq(ingredientGroupMemberships.groupId, ingredientGroups.id))
    .where(inArray(ingredientGroupMemberships.catalogId, ids))
    .orderBy(asc(ingredientGroups.sortOrder), asc(ingredientGroups.name));

  const groupsByCatalogId = new Map<string, IngredientGroup[]>();
  for (const row of rows) {
    const list = groupsByCatalogId.get(row.catalogId) ?? [];
    list.push({
      id: row.id,
      slug: row.slug,
      name: row.name,
      isAllergen: row.isAllergen,
      isBuiltin: row.isBuiltin,
      sortOrder: row.sortOrder,
    });
    groupsByCatalogId.set(row.catalogId, list);
  }

  return items.map((item) => {
    const groups = groupsByCatalogId.get(item.id) ?? [];
    return {
      id: item.id,
      name: item.name,
      nameNormalized: item.nameNormalized,
      category: item.category,
      isBuiltin: item.isBuiltin ?? 0,
      groups,
      groupIds: groups.map((g) => g.id),
    };
  });
}

/**
 * Upserts a linked avoidance (by catalogId or groupId) for a member.
 * Returns { avoidance, created } so routes can return 201 or 200.
 */
export async function upsertLinkedAvoidance(params: {
  memberId: string;
  catalogId?: string | null;
  groupId?: string | null;
  avoidanceValue?: string;
  severity: "dislike" | "avoid";
  reason?: string | null;
}): Promise<{ avoidance: Avoidance | null; created: boolean; error?: string }> {
  if (params.groupId) {
    const group = await db.query.ingredientGroups.findFirst({
      where: eq(ingredientGroups.id, params.groupId),
    });
    if (!group) return { avoidance: null, created: false, error: "Ingredient group not found" };

    const existing = await db
      .select()
      .from(memberAvoidances)
      .where(and(eq(memberAvoidances.memberId, params.memberId), eq(memberAvoidances.groupId, group.id)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(memberAvoidances)
        .set({
          severity: params.severity,
          avoidanceValue: group.name,
          ...(params.reason !== undefined ? { reason: params.reason } : {}),
        })
        .where(eq(memberAvoidances.id, existing[0].id));
      const updated = await getAvoidanceById(existing[0].id);
      return { avoidance: updated, created: false };
    }

    const id = randomUUID();
    await db.insert(memberAvoidances).values({
      id,
      memberId: params.memberId,
      groupId: group.id,
      catalogId: null,
      avoidanceValue: group.name,
      reason: params.reason ?? null,
      severity: params.severity,
    });
    return { avoidance: await getAvoidanceById(id), created: true };
  }

  if (params.catalogId) {
    const item = await db.query.ingredientCatalog.findFirst({
      where: eq(ingredientCatalog.id, params.catalogId),
    });
    if (!item) return { avoidance: null, created: false, error: "Catalog ingredient not found" };

    const existing = await db
      .select()
      .from(memberAvoidances)
      .where(and(eq(memberAvoidances.memberId, params.memberId), eq(memberAvoidances.catalogId, item.id)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(memberAvoidances)
        .set({
          severity: params.severity,
          avoidanceValue: item.name,
          ...(params.reason !== undefined ? { reason: params.reason } : {}),
        })
        .where(eq(memberAvoidances.id, existing[0].id));
      const updated = await getAvoidanceById(existing[0].id);
      return { avoidance: updated, created: false };
    }

    const id = randomUUID();
    await db.insert(memberAvoidances).values({
      id,
      memberId: params.memberId,
      catalogId: item.id,
      groupId: null,
      avoidanceValue: item.name,
      reason: params.reason ?? null,
      severity: params.severity,
    });
    return { avoidance: await getAvoidanceById(id), created: true };
  }

  // Legacy unlinked text entry (kept supported for backwards compatibility with older callers)
  const id = randomUUID();
  await db.insert(memberAvoidances).values({
    id,
    memberId: params.memberId,
    catalogId: null,
    groupId: null,
    avoidanceValue: params.avoidanceValue!.trim(),
    reason: params.reason ?? null,
    severity: params.severity,
  });
  return { avoidance: await getAvoidanceById(id), created: true };
}
