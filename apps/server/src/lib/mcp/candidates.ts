import { eq } from "drizzle-orm";
import { ASSISTANT_PERMISSIONS, type AssistantPermission } from "@home-cms/shared";
import { roleCovers } from "@/lib/auth/rbac";
import { db } from "@/lib/db/client";
import { familyMembers, users, type User } from "@/lib/db/schema";
import { capToRole } from "./connections";

/** The members this user may connect an assistant for, themselves first: those with a login and no more rights. */
export async function listAssistantCandidates(
  user: Pick<User, "id" | "role">,
): Promise<{ id: string; name: string; allowed: AssistantPermission[] }[]> {
  const rows = await db
    .select({ id: familyMembers.id, name: familyMembers.name, userId: users.id, role: users.role })
    .from(familyMembers)
    .innerJoin(users, eq(familyMembers.userId, users.id));
  return rows
    .filter((row) => roleCovers(user, row.role))
    .sort((a, b) => Number(b.userId === user.id) - Number(a.userId === user.id) || a.name.localeCompare(b.name))
    .map(({ id, name, role }) => ({ id, name, allowed: capToRole([...ASSISTANT_PERMISSIONS], role) }))
    .filter(({ allowed }) => allowed.length > 0);
}
