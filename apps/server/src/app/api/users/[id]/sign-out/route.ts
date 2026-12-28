import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { endAllSessions } from "@/lib/auth/jwt";
import { revokeConnectionsOfMember } from "@/lib/mcp/connections";
import { db } from "@/lib/db/client";
import { familyMembers, users } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// For a lost or handed-down device: whoever has it needs the password again.
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const existing = await db.query.users.findFirst({ where: eq(users.id, params.id), columns: { id: true } });
  if (!existing) return err(ErrorCodes.NOT_FOUND, "User not found", 404);

  await endAllSessions(params.id);
  // The device may also hold the secrets of the assistants they connected.
  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, params.id),
    columns: { id: true },
  });
  if (member) revokeConnectionsOfMember(member.id);
  return ok({});
}
