import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateDeviceSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { approvePairRequest } from "@/lib/auth/pair-requests";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest, props: { params: Promise<{ code: string }> }) {
  const { code } = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const parsed = CreateDeviceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return err(ErrorCodes.VALIDATION_ERROR, "Enter a valid screen name", 400);

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
    columns: { id: true, name: true },
  });
  const device = approvePairRequest(code, {
    name: parsed.data.name,
    addedByMemberId: member?.id ?? null,
    addedByName: member?.name ?? null,
  });
  if (!device) return err(ErrorCodes.NOT_FOUND, "No tablet is waiting with this code", 404);
  return ok(device, 201);
}
