import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateAvoidanceSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getMemberAvoidances, upsertLinkedAvoidance } from "@/lib/recipes/avoidances";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const avoidances = await getMemberAvoidances(params.id);
  return ok(avoidances);
}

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
  const parsed = CreateAvoidanceSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const result = await upsertLinkedAvoidance({
    memberId: params.id,
    catalogId: parsed.data.catalogId ?? null,
    groupId: parsed.data.groupId ?? null,
    avoidanceValue: parsed.data.avoidanceValue,
    severity: parsed.data.severity,
    reason: parsed.data.reason ?? null,
  });

  if (result.error) {
    return err(ErrorCodes.NOT_FOUND, result.error, 404);
  }

  return ok(result.avoidance, result.created ? 201 : 200);
}
