import { type NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { requireAuthOrDevice } from "@/lib/auth/middleware";
import { hasRole, isChild } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { chores, choreAssignments, choreCompletions, familyMembers, notifications } from "@/lib/db/schema";
import { withBalanceLock } from "@/lib/chores/balance-lock";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Balances are always computed live from chore_completions + bank_transactions,
// so deleting the completion row cleanly reverses whichever reward (points or
// currency) it granted.
export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string; completionId: string }> },
) {
  const params = await props.params;
  const authResult = await requireAuthOrDevice(request);
  if (authResult instanceof Response) return authResult;

  const existing = await db.query.choreCompletions.findFirst({
    where: and(
      eq(choreCompletions.id, params.completionId),
      eq(choreCompletions.choreId, params.id),
    ),
  });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Completion not found", 404);

  // family_manager and admin can undo any completion. A household_member can
  // undo their own completion or a non-login household profile's completion
  // (kids on the shared kiosk session), but cannot undo another login-linked
  // member's completion or an orphaned completion whose member was removed.
  // A child's login can only undo its own.
  // A paired kitchen screen is nobody's, so it can only undo for those shared profiles.
  const user = authResult.kind === "user" ? authResult.user : null;
  if (!user || !hasRole(user, "family_manager")) {
    if (!existing.completedByMemberId) {
      return err(ErrorCodes.FORBIDDEN, "You don't have permission to undo this completion", 403);
    }
    const targetMember = await db.query.familyMembers.findFirst({
      where: eq(familyMembers.id, existing.completedByMemberId),
    });
    const callerIsOwner = user !== null && targetMember?.userId === user.id;
    const targetIsSharedProfile = targetMember?.userId === null && !(user && isChild(user));
    if (!callerIsOwner && !targetIsSharedProfile) {
      return err(ErrorCodes.FORBIDDEN, "You don't have permission to undo this completion", 403);
    }
  }

  const removeCompletion = async () =>
    db.transaction((tx) => {
      const [row] = tx
        .delete(choreCompletions)
        .where(
          and(
            eq(choreCompletions.id, params.completionId),
            eq(choreCompletions.choreId, params.id),
          ),
        )
        .returning()
        .all();
      if (!row) return null;

      // notifications.sourceId is a polymorphic pointer with no DB-level FK,
      // so clean up notifications tied to this completion atomically.
      tx.delete(notifications)
        .where(
          and(
            eq(notifications.sourceType, "chore_completion"),
            eq(notifications.sourceId, params.completionId),
          ),
        )
        .run();

      const chore = tx.select().from(chores).where(eq(chores.id, params.id)).get();
      if (chore && chore.rotationMode === "per_completion") {
        const activeAssignments = tx
          .select({ id: choreAssignments.id })
          .from(choreAssignments)
          .where(and(eq(choreAssignments.choreId, params.id), eq(choreAssignments.active, 1)))
          .all();
        if (activeAssignments.length >= 2) {
          tx.update(chores)
            .set({ rotationIndex: sql`${chores.rotationIndex} - 1` })
            .where(eq(chores.id, params.id))
            .run();
        }
      }

      return row;
    });

  const deleted = existing.completedByMemberId
    ? await withBalanceLock(existing.completedByMemberId, removeCompletion)
    : await removeCompletion();
  if (!deleted) return err(ErrorCodes.NOT_FOUND, "Completion not found", 404);

  return ok({});
}
