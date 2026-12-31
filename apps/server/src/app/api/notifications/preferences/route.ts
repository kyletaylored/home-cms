import { type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { NOTIFICATION_KINDS, UpdateNotificationChoiceSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";
import { getNotificationChoices, setNotificationChoice } from "@/lib/notifications/preferences";

const ownMember = (userId: string) => db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, userId) });

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const member = await ownMember(authResult.user.id);
  return ok(member ? await getNotificationChoices(member.id, authResult.user) : []);
}

export async function PUT(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const parsed = UpdateNotificationChoiceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  const refused = requireRole(authResult, NOTIFICATION_KINDS[parsed.data.type].role);
  if (refused) return refused;

  const member = await ownMember(authResult.user.id);
  if (!member) return err(ErrorCodes.NOT_FOUND, "No family member profile linked to this account", 404);

  await setNotificationChoice(member.id, parsed.data.type, parsed.data.enabled);
  return ok(await getNotificationChoices(member.id, authResult.user));
}
