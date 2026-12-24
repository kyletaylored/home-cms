import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { BulkCreateAvoidancesSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { upsertLinkedAvoidance } from "@/lib/recipes/avoidances";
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
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const saved = [];
  for (const item of parsed.data.items) {
    const result = await upsertLinkedAvoidance({
      memberId: params.id,
      catalogId: item.catalogId ?? null,
      groupId: item.groupId ?? null,
      severity: item.severity,
      reason: item.reason ?? null,
    });
    if (result.error) {
      return err(ErrorCodes.NOT_FOUND, result.error, 404);
    }
    if (result.avoidance) saved.push(result.avoidance);
  }

  return ok(saved, 201);
}
