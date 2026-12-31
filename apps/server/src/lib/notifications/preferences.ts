import { and, eq } from "drizzle-orm";
import { NOTIFICATION_KINDS, NOTIFICATION_TYPES, type NotificationChoice, type NotificationType } from "@home-cms/shared";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { notificationPreferences, type User } from "@/lib/db/schema";

/** Whether a member gets this kind: their own choice, or the default when they never chose. */
export async function wantsNotification(memberId: string, type: NotificationType): Promise<boolean> {
  const choice = await db.query.notificationPreferences.findFirst({
    where: and(eq(notificationPreferences.memberId, memberId), eq(notificationPreferences.type, type)),
  });
  return choice ? choice.enabled === 1 : NOTIFICATION_KINDS[type].onByDefault;
}

/** The kinds that this person's role can get, and which are on. */
export async function getNotificationChoices(memberId: string, user: Pick<User, "role">): Promise<NotificationChoice[]> {
  const rows = await db.select().from(notificationPreferences).where(eq(notificationPreferences.memberId, memberId));
  const chosen = new Map(rows.map((row) => [row.type, row.enabled === 1]));
  return NOTIFICATION_TYPES.filter((type) => hasRole(user, NOTIFICATION_KINDS[type].role)).map((type) => {
    const { label, description, onByDefault } = NOTIFICATION_KINDS[type];
    return { type, label, description, enabled: chosen.get(type) ?? onByDefault };
  });
}

export async function setNotificationChoice(memberId: string, type: NotificationType, enabled: boolean): Promise<void> {
  const value = enabled ? 1 : 0;
  await db
    .insert(notificationPreferences)
    .values({ memberId, type, enabled: value })
    .onConflictDoUpdate({
      target: [notificationPreferences.memberId, notificationPreferences.type],
      set: { enabled: value },
    });
}
