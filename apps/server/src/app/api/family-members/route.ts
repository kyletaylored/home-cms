import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CreateFamilyMemberSchema, DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { getMemberAvoidances } from "@/lib/recipes/avoidances";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const members = await db.select().from(familyMembers);
  const withAvoidances = await Promise.all(
    members.map(async (member) => {
      const avoidances = await getMemberAvoidances(member.id);
      return { ...member, avoidances };
    }),
  );

  return ok(withAvoidances);
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "family_manager");
  if (roleCheck) return roleCheck;

  const body = await request.json().catch(() => null);
  const parsed = CreateFamilyMemberSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid family member data", 400);
  }

  const values = {
    id: randomUUID(),
    name: parsed.data.name,
    isKid: parsed.data.isKid,
    avatarColor: parsed.data.avatarColor ?? DEFAULT_MEMBER_COLOR,
    icon: parsed.data.icon ?? null,
    avatarUrl: null,
    rewardPreference: parsed.data.rewardPreference ?? null,
    birthday: parsed.data.birthday ?? null,
  };
  const [member] = await db.insert(familyMembers).values(values).returning();

  return ok({ ...member, avoidances: [] }, 201);
}
