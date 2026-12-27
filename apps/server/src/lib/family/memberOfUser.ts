import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers } from "@/lib/db/schema";

/** The family member a login belongs to: who gets named for what that person adds. */
export async function memberIdOfUser(userId: string): Promise<string | null> {
  const member = await db.query.familyMembers.findFirst({
    where: eq(familyMembers.userId, userId),
    columns: { id: true },
  });
  return member?.id ?? null;
}
