import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateRewardSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { rewards, familyMembers } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const allRewards = await db.select().from(rewards);
  return ok(allRewards);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = CreateRewardSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const creatorMember = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
  });

  const values = {
    id: randomUUID(),
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    costType: parsed.data.costType,
    cost: parsed.data.cost,
    icon: parsed.data.icon ?? null,
    createdByMemberId: creatorMember?.id ?? null,
  };
  const [reward] = await db.insert(rewards).values(values).returning();

  return ok(reward, 201);
}
