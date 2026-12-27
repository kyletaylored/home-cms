import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { UpdateMcpConnectionSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole, roleCovers } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, users } from "@/lib/db/schema";
import { getConnection, revokeConnection, updateConnection } from "@/lib/mcp/connections";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const existing = await getConnection(params.id);
  if (!existing) return err(ErrorCodes.NOT_FOUND, "Connection not found", 404);

  const body = await request.json().catch(() => null);
  const parsed = UpdateMcpConnectionSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.issues[0]?.message ?? "Invalid connection", 400);
  }

  const [member] = await db
    .select({ role: users.role })
    .from(familyMembers)
    .innerJoin(users, eq(familyMembers.userId, users.id))
    .where(eq(familyMembers.id, existing.memberId));
  if (!member || !roleCovers(authResult.user, member.role)) {
    return err(ErrorCodes.FORBIDDEN, "You can't change the connection of someone with more rights than you", 403);
  }

  const updated = await updateConnection(params.id, parsed.data);
  if (!updated) return err(ErrorCodes.NOT_FOUND, "Connection not found", 404);
  return ok(updated);
}

// Any manager may disconnect any assistant, an admin's too: it only ever takes access away.
export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  if (!revokeConnection(params.id)) return err(ErrorCodes.NOT_FOUND, "Connection not found", 404);
  return ok({});
}
