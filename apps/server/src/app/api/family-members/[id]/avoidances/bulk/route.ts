import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { BulkCreateAvoidancesSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, ingredientCatalog, ingredientGroups, memberAvoidances } from "@/lib/db/schema";
import { getAvoidanceById } from "@/lib/recipes/avoidances";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, params.id),
  });
  if (!member) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = BulkCreateAvoidancesSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid avoidance preferences", 400);
  }

  const groupIds = [...new Set(parsed.data.items.map((i) => i.groupId).filter((id): id is string => Boolean(id)))];
  const catalogIds = [
    ...new Set(parsed.data.items.map((i) => i.catalogId).filter((id): id is string => Boolean(id))),
  ];

  // Validate all referenced targets upfront before writing anything so we never leave partial writes on 404.
  const groupRows =
    groupIds.length > 0
      ? await db.select().from(ingredientGroups).where(inArray(ingredientGroups.id, groupIds))
      : [];
  const groupById = new Map(groupRows.map((g) => [g.id, g]));
  for (const id of groupIds) {
    if (!groupById.has(id)) return err(ErrorCodes.NOT_FOUND, "Ingredient group not found", 404);
  }

  const catalogRows =
    catalogIds.length > 0
      ? await db.select().from(ingredientCatalog).where(inArray(ingredientCatalog.id, catalogIds))
      : [];
  const catalogById = new Map(catalogRows.map((c) => [c.id, c]));
  for (const id of catalogIds) {
    if (!catalogById.has(id)) return err(ErrorCodes.NOT_FOUND, "Catalog ingredient not found", 404);
  }

  // Write the whole batch atomically inside a single SQLite transaction.
  const savedIds = db.transaction((tx) => {
    const ids: string[] = [];
    for (const item of parsed.data.items) {
      if (item.groupId) {
        const group = groupById.get(item.groupId)!;
        const existing = tx
          .select()
          .from(memberAvoidances)
          .where(and(eq(memberAvoidances.memberId, params.id), eq(memberAvoidances.groupId, group.id)))
          .get();
        if (existing) {
          tx.update(memberAvoidances)
            .set({
              severity: item.severity,
              avoidanceValue: group.name,
              ...(item.reason !== undefined ? { reason: item.reason } : {}),
            })
            .where(eq(memberAvoidances.id, existing.id))
            .run();
          ids.push(existing.id);
        } else {
          const id = randomUUID();
          tx.insert(memberAvoidances)
            .values({
              id,
              memberId: params.id,
              groupId: group.id,
              catalogId: null,
              avoidanceValue: group.name,
              reason: item.reason ?? null,
              severity: item.severity,
            })
            .run();
          ids.push(id);
        }
      } else if (item.catalogId) {
        const catalogItem = catalogById.get(item.catalogId)!;
        const existing = tx
          .select()
          .from(memberAvoidances)
          .where(and(eq(memberAvoidances.memberId, params.id), eq(memberAvoidances.catalogId, catalogItem.id)))
          .get();
        if (existing) {
          tx.update(memberAvoidances)
            .set({
              severity: item.severity,
              avoidanceValue: catalogItem.name,
              ...(item.reason !== undefined ? { reason: item.reason } : {}),
            })
            .where(eq(memberAvoidances.id, existing.id))
            .run();
          ids.push(existing.id);
        } else {
          const id = randomUUID();
          tx.insert(memberAvoidances)
            .values({
              id,
              memberId: params.id,
              catalogId: catalogItem.id,
              groupId: null,
              avoidanceValue: catalogItem.name,
              reason: item.reason ?? null,
              severity: item.severity,
            })
            .run();
          ids.push(id);
        }
      }
    }
    return ids;
  });

  const saved = (await Promise.all(savedIds.map((id) => getAvoidanceById(id)))).filter(
    (row): row is NonNullable<typeof row> => Boolean(row),
  );
  return ok(saved, 201);
}
