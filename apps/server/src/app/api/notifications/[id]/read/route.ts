import { type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db/client";
import { familyMembers, notifications } from "@/lib/db/schema";
import { ok } from "@/lib/api/response";

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  // Synthesized "due soon" notifications (see synthesizeDueSoonNotifications)
  // have no backing row — marking one read is a no-op, not an error.
  if (params.id.startsWith("task-due:")) return ok({});

  const member = await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, authResult.user.id) });
  if (!member) return ok({});

  await db
    .update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(and(eq(notifications.id, params.id), eq(notifications.memberId, member.id)));
  return ok({});
}
