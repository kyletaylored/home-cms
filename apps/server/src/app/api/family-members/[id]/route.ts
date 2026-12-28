import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { UpdateFamilyMemberSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, recipes, mealRatings } from "@/lib/db/schema";
import { getMemberAvoidances } from "@/lib/recipes/avoidances";
import { revokeConnectionsOfMember } from "@/lib/mcp/connections";
import { deleteMemberAvatar } from "@/lib/images/uploads";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateFamilyMemberSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid family member data", 400);
  }

  const updates = {
    ...parsed.data,
    ...(parsed.data.icon !== undefined
      ? { icon: parsed.data.icon === "" ? null : parsed.data.icon }
      : {}),
  };

  await db
    .update(familyMembers)
    .set(updates)
    .where(eq(familyMembers.id, params.id));

  const updated = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, params.id),
  });
  const avoidances = await getMemberAvoidances(params.id);

  return ok({ ...updated, avoidances });
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.id, params.id),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);

  // Otherwise the login stays behind with nobody attached to it. Deleting a login is up to an admin.
  if (existing.userId) {
    return err(
      ErrorCodes.CONFLICT,
      `${existing.name} has a login. An admin has to delete it first, under Settings → Manage users.`,
      409,
    );
  }

  // recipes.created_by_member_id and meal_ratings.rated_by_member_id lost
  // their FK action when added via a later ALTER TABLE migration (SQLite
  // limitation, same as family_members.user_id) — null them out explicitly
  // rather than relying on an ON DELETE SET NULL that isn't actually in
  // effect at the DB level, or this delete throws a raw FK error.
  await db
    .update(recipes)
    .set({ createdByMemberId: null })
    .where(eq(recipes.createdByMemberId, params.id));
  await db
    .update(mealRatings)
    .set({ ratedByMemberId: null })
    .where(eq(mealRatings.ratedByMemberId, params.id));
  // Their own go with the row; the ones they made for others would only lose their name.
  revokeConnectionsOfMember(params.id);
  await db.delete(familyMembers).where(eq(familyMembers.id, params.id));
  deleteMemberAvatar(existing.avatarUrl);
  return ok({});
}
