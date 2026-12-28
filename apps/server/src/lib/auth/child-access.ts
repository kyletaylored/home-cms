import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, type User } from "@/lib/db/schema";
import { isChild } from "./rbac";

/** True when a child's login is used for another member, or for something that belongs to nobody. */
export async function childActsForOther(user: User, memberId: string | null): Promise<boolean> {
  if (!isChild(user)) return false;
  const own = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, user.id),
    columns: { id: true },
  });
  return !own || own.id !== memberId;
}
