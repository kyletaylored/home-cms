import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { randomUUID } from "node:crypto";
import { db } from "./client";
import { users, familyMembers } from "./schema";

// Every login-capable user should have a matching household roster entry so
// recipe/rating authorship always has someone to attribute to. Installs that
// predate this link (or ran the setup wizard before it created one) are
// missing it — this closes that gap idempotently on every boot.
export async function backfillAdminFamilyMembers(): Promise<void> {
  const allUsers = await db.select().from(users);
  const linked = await db
    .select({ userId: familyMembers.userId })
    .from(familyMembers);
  const linkedIds = new Set(linked.map((row) => row.userId).filter(Boolean));

  for (const user of allUsers) {
    if (linkedIds.has(user.id)) continue;
    await db.insert(familyMembers).values({
      id: randomUUID(),
      name: user.name,
      isKid: 0,
      avatarColor: DEFAULT_MEMBER_COLOR,
      userId: user.id,
    });
  }
}
