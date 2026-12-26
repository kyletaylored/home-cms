# Chores and roles: original proposal

> Built since then. This is the reasoning behind it, not a description of what exists: see the Chores and Family pages in
> the docs for that.

**Status: proposed, not implemented.** This is a design document for review, in the same spirit as
the original PRD — it exists to align on data relationships and scope before any schema or code
work starts. Nothing described here exists yet.

## Why

Two related asks: bring FamilyPlate's household management closer to what
[Chorsee](https://chorsee.com/) does for chores (create a chore, give it a value, assign it to a
person and a day, track completion), and — because that requires more than one person to actually
have a login — extend the existing single-admin auth model so family members can have their own
accounts, which in turn requires real role-based access control instead of "any authenticated user
can do anything."

These two asks are tightly coupled: chores are meaningless if the only person who can log in is the
admin, and letting more people log in is unsafe without permission boundaries. RBAC is the
prerequisite, not a chores implementation detail — it should land first and apply to every existing
feature (recipes, family, settings), not just chores.

## Part 1 — Family accounts

### Current state

`family_members.userId` already exists (added for authorship attribution) but is only ever
populated by the setup wizard for the admin. There is no UI to give an existing family member a
login, and no self-service signup.

### Proposed flow

Adding or editing a family member gains an **"Give this person a login"** toggle. When enabled:

- If the member doesn't have an email yet, one is required (needed for password reset and, per the
  existing dual-OAuth design, for "Sign in with Google" to work for them too).
- The creating admin/family-manager sets a temporary password (or the flow generates one and shows
  it once, admin's choice) — the new user is not required to change it on first login for v1, but
  that's a reasonable fast-follow.
- This creates a real `users` row and links it via the existing `family_members.userId` FK — no
  schema change needed for the link itself, only for the new fields below.

### Schema additions

```typescript
// users — add a role that actually distinguishes capability, not just a
// free-text default. Existing rows default to 'admin' (backfilled), so no
// migration-time behavior change for the current single-admin install.
role: text("role").notNull().default("admin"), // 'admin' | 'family_manager' | 'household_member'
```

No new table is required for the account itself — `users` + `family_members.userId` already model
"a household member who can log in" correctly. The only gap was UI and the role granularity.

## Part 2 — RBAC

### Roles

| Role                | Scope |
| -------------------- | ----- |
| **Admin**             | Full system access: everything below, plus settings (API keys, OTel, household name), and managing other users' roles/accounts. Exactly one admin exists today (the setup-wizard account); RBAC should allow promoting additional accounts to admin later, not hard-code a single-admin assumption. |
| **Family manager**    | Manage recipes (create/edit/delete), family members (add/edit/remove, avoidances), chores (create/edit/delete, assign), meal plans, shopping lists. Cannot change household-wide settings (API keys, OTel config) or other users' roles. |
| **Household member**  | Self-scoped: view recipes/meal plans/shopping list, rate recipes, complete/mark-done their own assigned chores, edit their own profile. Cannot create/edit/delete recipes, family members, or chores; cannot see or manage other members' accounts. |

This is deliberately a coarse three-tier model, not a full permissions-matrix-per-resource system —
matching the "start with admin / family manager / household member" framing. A finer-grained
permission table is a plausible future extension but would be premature now with no real usage data
on what households actually need to restrict.

### Where enforcement lives

Every existing `requireAuth()` call in an API route currently only checks "is this a valid token" —
it needs a companion `requireRole(user, minimumRole)` (or a small set of named capability checks,
e.g. `canManageRecipes(user)`) used the same way. This touches most existing route handlers
(recipes, family-members, meal-plans, settings), which is the main reason this is sequenced before
chores rather than alongside them — better to land the enforcement mechanism once, deliberately,
than bolt it on route-by-route while also building a new feature.

Proposed helper shape, consistent with the existing `requireAuth`/`requireUser` pattern:

```typescript
// lib/auth/rbac.ts
export type Role = "admin" | "family_manager" | "household_member";

const ROLE_RANK: Record<Role, number> = { household_member: 0, family_manager: 1, admin: 2 };

export function hasRole(user: { role: string }, minimum: Role): boolean {
  return ROLE_RANK[user.role as Role] >= ROLE_RANK[minimum];
}

// Mirrors requireAuth's "return the 403 Response, or fall through" pattern.
export function requireRole(
  authResult: { user: User },
  minimum: Role,
): NextResponse | null {
  if (!hasRole(authResult.user, minimum)) {
    return err(ErrorCodes.FORBIDDEN, "Not allowed", 403);
  }
  return null;
}
```

Page-level gating (hide/disable UI a household member shouldn't use) is a UX nicety, not a security
boundary — the API-level check is what actually matters; pages should just avoid rendering
affordances for actions that would 403 anyway.

### Migration path for existing installs

Every existing `users` row defaults to `role = "admin"` already (schema default), so a single-admin
install sees no behavior change after this ships — the new roles only matter once a second account
exists.

## Part 3 — Chores

### Data model

```typescript
export const chores = sqliteTable("chores", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  value: integer("value").default(0), // points, or cents if tracking an allowance — see "Open questions"
  recurrence: text("recurrence"), // null = one-off; otherwise a simple rule, see below
  createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

// One row per (chore, day) instance — this is the assignable, completable
// unit. A recurring chore generates one of these per occurrence (materialized
// ahead of time on a rolling window, e.g. 2 weeks out, rather than computed
// on the fly) rather than every consumer re-deriving "is today an occurrence."
export const choreAssignments = sqliteTable("chore_assignments", {
  id: text("id").primaryKey(),
  choreId: text("chore_id").notNull().references(() => chores.id, { onDelete: "cascade" }),
  assignedToMemberId: text("assigned_to_member_id")
    .notNull()
    .references(() => familyMembers.id, { onDelete: "cascade" }),
  dueDate: text("due_date").notNull(), // ISO date
  status: text("status").notNull().default("pending"), // 'pending' | 'done' | 'approved' | 'skipped'
  completedAt: text("completed_at"),
  approvedByMemberId: text("approved_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

Attribution again points at `family_members.id`, matching the existing recipe/rating convention —
`chores`/`choreAssignments` never reference `users.id` directly, consistent with "users are
auth-only, family_members are the first-class household identity."

**Recurrence** — simplest workable model: a `recurrence` string like `"daily"`, `"weekly:mon,wed,fri"`,
or null for one-off, interpreted by a small generator function (analogous to the existing
`lib/planner/autofill.ts` pattern) that materializes `choreAssignments` rows for a rolling window.
This avoids needing a full RRULE parser for v1; if recurrence needs get more complex later, the
`recurrence` column can be repurposed to hold an RRULE string without a schema change.

**Approval workflow** — `status: "done"` (household member marked it complete) is distinct from
`"approved"` (a family manager/admin confirmed it) so a value/points-bearing chore can't be
self-certified for reward purposes if a household wants that control; households that don't care
can just treat "done" as terminal and never use "approved."

### API surface (sketch)

| Method | Path                                    | Min role         |
| ------ | ---------------------------------------- | ----------------- |
| GET    | `/api/chores`                            | household_member  |
| POST   | `/api/chores`                            | family_manager     |
| PATCH  | `/api/chores/:id`                        | family_manager     |
| DELETE | `/api/chores/:id`                        | family_manager     |
| GET    | `/api/chore-assignments?week_start=`     | household_member  |
| POST   | `/api/chore-assignments`                 | family_manager     |
| PATCH  | `/api/chore-assignments/:id`             | household_member for their own assignment's status; family_manager for anyone's |
| DELETE | `/api/chore-assignments/:id`             | family_manager     |

### UI surface (sketch)

- A new **Chores** nav item (parallel to Family/Recipes), gated so household members only see their
  own assignments while family managers/admins see everyone's.
- A weekly grid similar in spirit to the existing meal planner grid (`components/planner-grid.tsx`
  is a reasonable structural reference — day columns, drag/tap-to-complete cards).
- Chore templates managed from a list/form similar to the recipe list.

## Open questions before implementation starts

1. **Value semantics** — is `chores.value` abstract points, or real currency (an allowance)? This
   affects whether we need a redemption/payout ledger (a bigger addition) or just a running score
   display. Chorsee supports both points and money; recommend starting with plain integer "points"
   and treating currency as a future unit-conversion display concern, not a new table.
2. **Self-registration** — can a household member ever create their own account (e.g. a teenager
   signing up with an invite code), or is account creation always admin/family-manager-initiated?
   The spec above assumes the latter (matches the existing "Sign in with Google never
   self-registers" precedent).
3. **Kids without email** — young kids may not have their own email address, which blocks both the
   password-reset flow and Gravatar. Proposal: email stays optional for household-member accounts;
   password reset for emailless accounts falls back to "ask an admin/family-manager to reset it for
   you" via the existing family management UI, rather than blocking account creation entirely.
4. **Notifications** — Chorsee sends reminders/notifications for due chores. FamilyPlate has no
   notification system today (web push, email digest, etc.) — out of scope for v1 unless explicitly
   requested; a chores UI that's just correct and visible on login is a reasonable v1 bar.

## Suggested sequencing

1. RBAC foundation: `users.role` enum widening, `lib/auth/rbac.ts`, retrofit existing routes
   (recipes, family-members, settings, meal-plans) with role checks. No user-visible feature change
   for the existing single-admin install — this is infrastructure.
2. Family account creation UI (the "give this person a login" toggle) — depends on RBAC existing so
   a newly-created household-member account is meaningfully restricted from day one.
3. Chores data model + API + UI, gated by the roles from step 1.

This lets each phase be verified independently (RBAC changes nothing observable for today's single
admin; account creation is testable before chores exist; chores is the only phase with real new
UI surface) rather than shipping one large, hard-to-review change.
