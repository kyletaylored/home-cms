import { isChild } from "@/lib/auth/rbac";
import { memberIdOfUser } from "@/lib/family/memberOfUser";
import type { User } from "@/lib/db/schema";

/**
 * Whose vote may be shown and preselected. Nobody's on a shared screen, which is a paired one (no `user`) or a tablet in
 * kiosk mode with someone's login: everyone who walks past can see it and tap. A child's own device stays theirs.
 */
export async function pollViewer(user: User | null, kioskCookie: string | undefined) {
  const onlySelf = user !== null && isChild(user);
  const shared = user === null || (kioskCookie === "1" && !onlySelf);
  return { memberId: shared ? null : await memberIdOfUser(user.id), onlySelf };
}
