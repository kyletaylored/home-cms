import { ROLES, type Role } from "@home-cms/shared";
import type { User } from "@/lib/db/schema";
import { err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export type { Role };

const ROLE_RANK: Record<Role, number> = {
  child: -1,
  household_member: 0,
  family_manager: 1,
  admin: 2,
};

function normalizeRole(role: string): Role {
  // Pre-RBAC installs only ever wrote 'admin' or the unused 'member' default —
  // treat anything unrecognized as a household member rather than throwing.
  return ROLES.find((known) => known === role) ?? "household_member";
}

/** A child's login can only do what lib/auth/child-calls.ts lists. */
export function isChild(user: Pick<User, "role">): boolean {
  return user.role === "child";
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
