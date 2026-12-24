import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { ApplyStarterPacksSchema, STARTER_PACKS } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { applyStarterPacks } from "@/lib/starter-packs/apply";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = ApplyStarterPacksSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  // Same rule as creating them one by one: anyone can make a list, chores and rewards need a manager.
  const onlyLists = parsed.data.packs.every(
    ({ id }) => STARTER_PACKS.find((pack) => pack.id === id)?.kind === "lists",
  );
  if (!onlyLists) {
    const roleCheck = requireRole(authResult, "family_manager");
    if (roleCheck) return roleCheck;
  }

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
  });
  return ok(await applyStarterPacks(parsed.data.packs, member?.id ?? null), 201);
}
