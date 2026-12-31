import { type NextRequest } from "next/server";
import { and, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { NOTIFICATION_KINDS, NOTIFICATION_TYPES } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, notifications } from "@/lib/db/schema";
import { toIsoUtc } from "@/lib/calendar/wallTime";
import { CURRENT_TYPES, updateCurrentNotifications } from "@/lib/notifications/current";
import { ok } from "@/lib/api/response";

// Newest first. Notifications about how things are now, such as a due task, are brought up to date first.
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, authResult.user.id),
  });
  if (!member) return ok([]);

  await updateCurrentNotifications(member.id);
  const notTheirs = NOTIFICATION_TYPES.filter((type) => !hasRole(authResult.user, NOTIFICATION_KINDS[type].role));
  const rows = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.memberId, member.id), notInArray(notifications.type, notTheirs)))
    // What is still so, such as a due task, comes first here so that the limit never drops it.
    .orderBy(desc(inArray(notifications.type, [...CURRENT_TYPES])), desc(sql`datetime(${notifications.createdAt})`))
    .limit(50);
  // Older rows have SQLite's own format, which is UTC but doesn't say so.
  const items = rows.map((row) => ({ ...row, createdAt: toIsoUtc(row.createdAt) || null }));
  return ok(items.sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? "") || 0));
}
