import { type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { UpdateAvoidanceSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { ingredientCatalog, ingredientGroups, memberAvoidances } from "@/lib/db/schema";
import { getAvoidanceById } from "@/lib/recipes/avoidances";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string; avoidanceId: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.memberAvoidances.findFirst({
    where: and(
      eq(memberAvoidances.id, params.avoidanceId),
      eq(memberAvoidances.memberId, params.id),
    ),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Avoidance not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateAvoidanceSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid avoidance update", 400);
  }

  const updates: Partial<typeof memberAvoidances.$inferInsert> = {};
  if (parsed.data.severity !== undefined) updates.severity = parsed.data.severity;
  if (parsed.data.reason !== undefined) updates.reason = parsed.data.reason;

  if (parsed.data.groupId) {
    const group = await db.query.ingredientGroups.findFirst({
      where: eq(ingredientGroups.id, parsed.data.groupId),
    });
    if (!group) return err(ErrorCodes.NOT_FOUND, "Ingredient group not found", 404);

    const dup = await db
      .select()
      .from(memberAvoidances)
      .where(and(eq(memberAvoidances.memberId, params.id), eq(memberAvoidances.groupId, group.id)))
      .limit(1);
    if (dup.length > 0 && dup[0].id !== existing.id) {
      // Never downgrade an existing "avoid" to "dislike" when merging, and preserve reason.
      const nextSeverity =
        dup[0].severity === "avoid" || existing.severity === "avoid" || parsed.data.severity === "avoid"
          ? "avoid"
          : "dislike";
      const nextReason = parsed.data.reason ?? dup[0].reason ?? existing.reason;
      await db
        .update(memberAvoidances)
        .set({ severity: nextSeverity, reason: nextReason })
        .where(eq(memberAvoidances.id, dup[0].id));
      await db.delete(memberAvoidances).where(eq(memberAvoidances.id, existing.id));
      return ok(await getAvoidanceById(dup[0].id));
    }

    updates.groupId = group.id;
    updates.catalogId = null;
    updates.avoidanceValue = group.name;
  } else if (parsed.data.catalogId) {
    const item = await db.query.ingredientCatalog.findFirst({
      where: eq(ingredientCatalog.id, parsed.data.catalogId),
    });
    if (!item) return err(ErrorCodes.NOT_FOUND, "Catalog ingredient not found", 404);

    const dup = await db
      .select()
      .from(memberAvoidances)
      .where(and(eq(memberAvoidances.memberId, params.id), eq(memberAvoidances.catalogId, item.id)))
      .limit(1);
    if (dup.length > 0 && dup[0].id !== existing.id) {
      // Never downgrade an existing "avoid" to "dislike" when merging, and preserve reason.
      const nextSeverity =
        dup[0].severity === "avoid" || existing.severity === "avoid" || parsed.data.severity === "avoid"
          ? "avoid"
          : "dislike";
      const nextReason = parsed.data.reason ?? dup[0].reason ?? existing.reason;
      await db
        .update(memberAvoidances)
        .set({ severity: nextSeverity, reason: nextReason })
        .where(eq(memberAvoidances.id, dup[0].id));
      await db.delete(memberAvoidances).where(eq(memberAvoidances.id, existing.id));
      return ok(await getAvoidanceById(dup[0].id));
    }

    updates.catalogId = item.id;
    updates.groupId = null;
    updates.avoidanceValue = item.name;
  }

  if (Object.keys(updates).length > 0) {
    await db
      .update(memberAvoidances)
      .set(updates)
      .where(eq(memberAvoidances.id, existing.id));
  }

  return ok(await getAvoidanceById(existing.id));
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string; avoidanceId: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.memberAvoidances.findFirst({
    where: and(
      eq(memberAvoidances.id, params.avoidanceId),
      eq(memberAvoidances.memberId, params.id),
    ),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Avoidance not found", 404);

  await db
    .delete(memberAvoidances)
    .where(and(eq(memberAvoidances.id, params.avoidanceId), eq(memberAvoidances.memberId, params.id)));
  return ok({});
}
