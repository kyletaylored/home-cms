import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { NOTIFICATION_KINDS, type NotificationType } from "@home-cms/shared";
import { hasRole } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, notifications, users } from "@/lib/db/schema";
import { wantsNotification } from "./preferences";

interface NotificationContent {
  type: NotificationType;
  title: string;
  body?: string;
  linkHref?: string;
  sourceType?: string;
  sourceId?: string;
}

/**
 * The one way a notification is stored after something happens. Someone who turned this kind off gets none. (Kinds that
 * follow from the current state, such as a due task, are in `current.ts`.) Returns whether it was stored.
 */
export async function emitNotification({ memberId, ...content }: NotificationContent & { memberId: string }): Promise<boolean> {
  if (!(await wantsNotification(memberId, content.type))) return false;
  await db.insert(notifications).values({ id: randomUUID(), memberId, createdAt: new Date().toISOString(), ...content });
  return true;
}

/** Tells everyone whose role covers this kind (see `NOTIFICATION_KINDS`). Returns how many were told. */
export async function notifyAllowed(content: NotificationContent, options: { exceptMemberId?: string } = {}): Promise<number> {
  const { role } = NOTIFICATION_KINDS[content.type];
  const members = await db
    .select({ id: familyMembers.id, role: users.role })
    .from(familyMembers)
    .innerJoin(users, eq(familyMembers.userId, users.id));
  let told = 0;
  for (const member of members) {
    if (member.id === options.exceptMemberId || !hasRole(member, role)) continue;
    if (await emitNotification({ ...content, memberId: member.id })) told++;
  }
  return told;
}
