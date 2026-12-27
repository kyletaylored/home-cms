import type { User } from "@/lib/db/schema";
import { err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export type Role = "admin" | "family_manager" | "household_member";

const ROLE_RANK: Record<Role, number> = {
  household_member: 0,
  family_manager: 1,
  admin: 2,
};

function normalizeRole(role: string): Role {
  // Pre-RBAC installs only ever wrote 'admin' or the unused 'member' default —
  // treat anything unrecognized as the lowest tier rather than throwing.
  return role === "admin" || role === "family_manager" || role === "household_member"
    ? role
    : "household_member";
}

/** Whether `user` may act on something that has `role`'s rights: nobody can hand out more than they have. */
export function roleCovers(user: Pick<User, "role">, role: string): boolean {
  return hasRole(user, normalizeRole(role));
}

export function hasRole(user: Pick<User, "role">, minimum: Role): boolean {
  return ROLE_RANK[normalizeRole(user.role)] >= ROLE_RANK[minimum];
}

// Call after requireAuth() succeeds. Returns a 403 response to short-circuit
// on, or null to fall through — same shape as requireAuth's own result.
export function requireRole(authResult: { user: User }, minimum: Role): Response | null {
  if (!hasRole(authResult.user, minimum)) {
    return err(ErrorCodes.FORBIDDEN, "You don't have permission to do this", 403);
  }
  return null;
}
