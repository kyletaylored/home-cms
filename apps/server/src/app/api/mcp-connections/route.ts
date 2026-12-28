import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateMcpConnectionSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { hasRole, requireRole, roleCovers } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, users } from "@/lib/db/schema";
import { createConnection, listConnections } from "@/lib/mcp/connections";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  return ok(await listConnections());
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = CreateMcpConnectionSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.issues[0]?.message ?? "Invalid connection", 400);
  }

  const [member] = await db
    .select({ id: familyMembers.id, role: users.role })
    .from(familyMembers)
    .leftJoin(users, eq(familyMembers.userId, users.id))
    .where(eq(familyMembers.id, parsed.data.memberId));
  if (!member) return err(ErrorCodes.NOT_FOUND, "Family member not found", 404);
  if (!member.role) {
    return err(ErrorCodes.VALIDATION_ERROR, "Choose a family member who has a login", 400);
  }
  if (!hasRole({ role: member.role }, "household_member")) {
    return err(ErrorCodes.VALIDATION_ERROR, "This person's login can't have an assistant", 400);
  }
  if (!roleCovers(authResult.user, member.role)) {
    return err(ErrorCodes.FORBIDDEN, "You can't connect an assistant for someone with more rights than you", 403);
  }

  const creator = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
    columns: { id: true },
  });
  const created = await createConnection({ ...parsed.data, createdByMemberId: creator?.id ?? null });

  const response = ok(created, 201);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
