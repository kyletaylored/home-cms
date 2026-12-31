import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
  primaryKey,
  check,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(), // uuid
  name: text("name").notNull(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("admin"), // ROLES in @home-cms/shared
  email: text("email").unique(), // nullable — not required for existing installs
  avatarUrl: text("avatar_url"), // nullable — custom upload; falls back to Gravatar(email), then initials
  googleRefreshToken: text("google_refresh_token"), // null unless Calendar linked
  // Goes up when every session of the user ends. An access token carries the number it was made with, and an older one
  // is refused (lib/auth/jwt.ts).
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

export const refreshTokens = sqliteTable("refresh_tokens", {
  token: text("token").primaryKey(), // 32 bytes, hex
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(), // ISO datetime
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

export const passwordResetTokens = sqliteTable("password_reset_tokens", {
  // Hashed (SHA-256), unlike refresh_tokens.token — reset tokens are also
  // emailed and sit in a mail server/inbox indefinitely, so a DB leak alone
  // shouldn't be enough to replay a working reset link.
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(), // ISO datetime, createdAt + 1 hour
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

export const recipes = sqliteTable(
  "recipes",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    instructions: text("instructions"), // markdown
    servings: integer("servings").default(4),
    prepMinutes: integer("prep_minutes"),
    cookMinutes: integer("cook_minutes"),
    complexity: integer("complexity"), // 1–5
    kidFriendly: integer("kid_friendly").default(1), // 0|1
    cuisine: text("cuisine"),
    foodGroups: text("food_groups"), // JSON string[]
    tags: text("tags"), // JSON string[]
    source: text("source").default("user"), // 'user'|'ai'
    imageUrl: text("image_url"), // nullable — Pexels URL or /api/uploads/... path
    createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }), // nullable — null for AI-generated recipes with no human author
    createdAt: text("created_at").default(sql`(datetime('now'))`),
    updatedAt: text("updated_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    nameIdx: index("recipes_name_idx").on(table.name),
  }),
);

export const ingredientCatalog = sqliteTable(
  "ingredient_catalog",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    nameNormalized: text("name_normalized").notNull().unique(), // lowercase trimmed
    category: text("category").notNull(), // IngredientCategory
    isBuiltin: integer("is_builtin").default(0), // 0|1
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    normalizedIdx: index("catalog_normalized_idx").on(table.nameNormalized),
  }),
);

export const ingredientGroups = sqliteTable(
  "ingredient_groups",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(), // e.g. 'dairy', 'tree-nuts'
    name: text("name").notNull(), // e.g. 'Dairy', 'Tree nuts'
    isAllergen: integer("is_allergen").notNull().default(0), // 0|1 — common allergens shown first & in setup wizard
    isBuiltin: integer("is_builtin").notNull().default(1), // 0|1
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    sortIdx: index("ingredient_groups_sort_idx").on(table.sortOrder, table.name),
  }),
);

export const ingredientGroupMemberships = sqliteTable(
  "ingredient_group_memberships",
  {
    catalogId: text("catalog_id")
      .notNull()
      .references(() => ingredientCatalog.id, { onDelete: "cascade" }),
    groupId: text("group_id")
      .notNull()
      .references(() => ingredientGroups.id, { onDelete: "cascade" }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.catalogId, table.groupId] }),
    groupIdx: index("ingredient_group_memberships_group_idx").on(table.groupId),
  }),
);

export const recipeComponents = sqliteTable("recipe_components", {
  id: text("id").primaryKey(),
  recipeId: text("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // ComponentRole
  label: text("label").notNull(), // e.g. "Honey garlic glaze"
  swappable: integer("swappable").default(0),
  sortOrder: integer("sort_order").default(0),
});

export const ingredients = sqliteTable("ingredients", {
  id: text("id").primaryKey(),
  recipeId: text("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  catalogId: text("catalog_id")
    .notNull()
    .references(() => ingredientCatalog.id, { onDelete: "restrict" }),
  componentId: text("component_id").references(() => recipeComponents.id, {
    onDelete: "set null",
  }),
  quantity: text("quantity"), // e.g. "2 cups"
  optional: integer("optional").default(0),
});

export const mealRatings = sqliteTable(
  "meal_ratings",
  {
    id: text("id").primaryKey(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(), // 1–5
    ratedBy: text("rated_by").notNull(), // 'family' | member name
    ratedByMemberId: text("rated_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }), // nullable — populated when the rater is a specific linked member
    notes: text("notes"),
    cookedOn: text("cooked_on"), // ISO date
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    recipeIdx: index("ratings_recipe_idx").on(table.recipeId),
  }),
);

export const mealPlans = sqliteTable("meal_plans", {
  id: text("id").primaryKey(),
  weekStart: text("week_start").notNull(), // ISO date, Monday
  createdBy: text("created_by").references(() => users.id, {
    onDelete: "set null",
  }),
  notes: text("notes"),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

export const mealPlanEntries = sqliteTable(
  "meal_plan_entries",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => mealPlans.id, { onDelete: "cascade" }),
    // Nullable + set null (not cascade): a leftovers/freeform entry has no
    // recipe at all, and a recipe entry should survive its recipe being
    // deleted (falls back to a plain entry) rather than losing the whole
    // meal-plan row.
    recipeId: text("recipe_id").references(() => recipes.id, { onDelete: "set null" }),
    dayOfWeek: integer("day_of_week").notNull(), // 0=Mon, 6=Sun
    mealSlot: text("meal_slot").notNull(), // MealSlot
    entryKind: text("entry_kind").notNull().default("recipe"), // MealEntryKind: 'recipe' | 'leftovers' | 'freeform'
    // Self-referencing: which prior entry these are leftovers of. Nullable
    // even when entryKind === 'leftovers' — the source entry may have since
    // been deleted; onDelete: "set null" preserves the leftovers entry itself.
    leftoverSourceEntryId: text("leftover_source_entry_id").references(
      (): AnySQLiteColumn => mealPlanEntries.id,
      { onDelete: "set null" },
    ),
    freeformLabel: text("freeform_label"), // e.g. "Packed lunch", "Eating out" — only for entryKind === 'freeform'
    complexityOverride: integer("complexity_override"),
    gcalEventId: text("gcal_event_id"),
  },
  (table) => ({
    planDayIdx: index("entries_plan_day_idx").on(
      table.planId,
      table.dayOfWeek,
    ),
  }),
);

export const familyMembers = sqliteTable("family_members", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  isKid: integer("is_kid").default(0),
  // Legacy default kept to avoid a table rebuild; every insert path writes DEFAULT_MEMBER_COLOR explicitly.
  // eslint-disable-next-line no-restricted-syntax
  avatarColor: text("avatar_color").default("#6366f1"),
  icon: text("icon"), // nullable emoji/short label
  avatarUrl: text("avatar_url"), // nullable — custom uploaded photo; falls back to icon or initials
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }), // nullable — set when this member has a login
  rewardPreference: text("reward_preference"), // nullable — 'points' | 'currency', null defaults to 'points'
  birthday: text("birthday"), // nullable 'MM-DD' — no year, powers the dashboard birthdays widget
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

export const memberAvoidances = sqliteTable(
  "member_avoidances",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }),
    // Optional FK to a specific catalog ingredient or a whole ingredient group.
    // When both are null, the row is a legacy unmatched text entry kept for review.
    // onDelete: "restrict" prevents silently removing an ingredient or group someone avoids.
    catalogId: text("catalog_id").references(() => ingredientCatalog.id, {
      onDelete: "restrict",
    }),
    groupId: text("group_id").references(() => ingredientGroups.id, {
      onDelete: "restrict",
    }),
    // Display snapshot for linked rows (and the original typed text for legacy unmatched rows).
    avoidanceValue: text("avoidance_value").notNull(),
    reason: text("reason"),
    severity: text("severity").notNull().default("avoid"), // 'dislike' | 'avoid'
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    memberCatalogUnique: uniqueIndex("member_avoidances_member_catalog_unique")
      .on(table.memberId, table.catalogId)
      .where(sql`${table.catalogId} IS NOT NULL`),
    memberGroupUnique: uniqueIndex("member_avoidances_member_group_unique")
      .on(table.memberId, table.groupId)
      .where(sql`${table.groupId} IS NOT NULL`),
    memberIdx: index("member_avoidances_member_idx").on(table.memberId),
    targetExclusiveCheck: check(
      "member_avoidances_target_check",
      sql`NOT (${table.catalogId} IS NOT NULL AND ${table.groupId} IS NOT NULL)`,
    ),
  }),
);

export const kidsPicks = sqliteTable(
  "kids_picks",
  {
    id: text("id").primaryKey(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }),
    weekStart: text("week_start").notNull(), // ISO date
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    weekIdx: index("picks_week_idx").on(table.weekStart, table.memberId),
  }),
);

// A chore is the "what" and its reward config — who does it and on what
// schedule lives on chore_assignments, not here, since the same chore (e.g.
// "Make bed") can be assigned to multiple people who each need their own
// independent schedule and completion history.
export const chores = sqliteTable("chores", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon"), // nullable emoji/short label
  // At least one of these two must be set (enforced in the Zod schema, not
  // here) — a chore can offer points, currency, or both, so that the same
  // chore can pay a points-preferring kid and a currency-preferring kid
  // differently. See familyMembers.rewardPreference.
  pointsValue: integer("points_value"),
  currencyValueCents: integer("currency_value_cents"),
  rotationMode: text("rotation_mode").notNull().default("none"), // 'none' | 'per_completion' | 'weekly'
  rotationIndex: integer("rotation_index").notNull().default(0),
  rotationAnchorDate: text("rotation_anchor_date"), // nullable ISO YYYY-MM-DD (used for weekly rotation)
  active: integer("active").notNull().default(1), // soft-disable, keeps completion history
  createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

// The "who + when": one row per (chore, member) pair, carrying that pair's
// own recurrence — two people can share a chore on completely different
// schedules. Zero assignment rows for a chore means it's open to anyone,
// same as the old app's kids_picks pattern of attributing by memberId
// without requiring a prior relationship row.
export const choreAssignments = sqliteTable(
  "chore_assignments",
  {
    id: text("id").primaryKey(),
    choreId: text("chore_id")
      .notNull()
      .references(() => chores.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }), // this is the current roster, not history — cascades like member_avoidances
    recurrence: text("recurrence").notNull().default("once"), // 'once' | 'daily' | 'weekly'
    recurrenceDays: text("recurrence_days"), // JSON int[] (0=Mon..6=Sun), only used when recurrence='weekly'
    turnOrder: integer("turn_order").notNull().default(0),
    active: integer("active").notNull().default(1), // pause without losing the schedule setup
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    uniqueAssignment: uniqueIndex("chore_assignments_unique").on(table.choreId, table.memberId),
  }),
);

// Append-only event log — mirrors meal_ratings/kids_picks rather than a
// pre-generated set of occurrences. rewardType/rewardAmount are snapshotted
// at completion time (resolved from the completing member's
// rewardPreference against the chore's offered pointsValue/
// currencyValueCents) so editing a chore's reward later never rewrites
// history.
export const choreCompletions = sqliteTable(
  "chore_completions",
  {
    id: text("id").primaryKey(),
    choreId: text("chore_id")
      .notNull()
      .references(() => chores.id, { onDelete: "cascade" }),
    completedByMemberId: text("completed_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }), // nullable — preserves earning history if the member profile is later removed
    completedOn: text("completed_on").notNull(), // ISO date
    rewardType: text("reward_type").notNull(), // 'points' | 'currency'
    rewardAmount: integer("reward_amount").notNull(), // points, or cents if currency
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    choreDayIdx: index("completions_chore_day_idx").on(table.choreId, table.completedOn),
    memberIdx: index("completions_member_idx").on(table.completedByMemberId),
  }),
);

// The redeemable catalog — a reward always costs one currency, drawn from
// the same points/currency split as chores.
export const rewards = sqliteTable("rewards", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  costType: text("cost_type").notNull(), // 'points' | 'currency'
  cost: integer("cost").notNull(),
  icon: text("icon"),
  active: integer("active").notNull().default(1), // retire without losing redemption history
  createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

// The debit side of the bank. A member's balance is never stored — it's
// SUM(chore_completions.rewardAmount) for that member/currency PLUS
// SUM(bank_transactions.amount) for that member/currency, computed live the
// same way getAvgRating does for recipes, so it can never drift from the
// history that produced it. Covers redemptions (spend points/currency on a
// reward), payouts (a parent hands over cash offline and records it here to
// zero out that balance), and manual corrections.
export const bankTransactions = sqliteTable("bank_transactions", {
  id: text("id").primaryKey(),
  // Nullable, not notNull() — onDelete: "set null" requires it, since SQLite
  // enforces NOT NULL and ON DELETE SET NULL together inconsistently (the
  // delete itself fails rather than nulling the column). Preserves the
  // payout/redemption record as household history even if the profile is
  // later removed.
  memberId: text("member_id").references(() => familyMembers.id, { onDelete: "set null" }),
  currency: text("currency").notNull(), // 'points' | 'currency'
  amount: integer("amount").notNull(), // negative for redemption/payout, positive for a correction
  transactionType: text("transaction_type").notNull(), // 'redemption' | 'payout' | 'adjustment'
  rewardId: text("reward_id").references(() => rewards.id, { onDelete: "set null" }), // set only when transactionType='redemption'
  note: text("note"),
  recordedByMemberId: text("recorded_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }), // which adult processed this — PIN-gated at the API layer, not a role check
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

// The Google-sync-aware calendar surface — meals, tasks, and standalone
// events (school plays, birthdays). Chores are deliberately NOT represented
// here: they never sync to Google (a parent's phone calendar shouldn't fill
// up with "Make bed"), and the unified day/week view instead merges this
// table with a computed chore-occurrence overlay at read time, the same way
// PlannerGrid already computes which meal slot falls on which day from
// mealPlanEntries.dayOfWeek.
//
// sourceType/sourceId is a polymorphic back-pointer generalizing the one
// existing "optional link to one other table" precedent in this codebase,
// bankTransactions.rewardId, from "one other table" to "one of several" —
// there is no DB-level FK across a polymorphic pair, so referential
// integrity for sourceId is an app-layer concern: each source table's
// delete path must also null/soft-delete its calendar_events row, the same
// trust boundary bankTransactions.rewardId already accepts.
export const calendarEvents = sqliteTable(
  "calendar_events",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    location: text("location"),
    startAt: text("start_at").notNull(), // ISO datetime, UTC
    endAt: text("end_at").notNull(),
    allDay: integer("all_day").notNull().default(0), // 0|1
    sourceType: text("source_type"), // null (standalone event) | 'meal_plan_entry' | 'task'
    sourceId: text("source_id"), // joins the real row in the source table when sourceType is set
    createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    // Who the event is "for," distinct from createdByMemberId (who added
    // it) — e.g. a parent adds a school event that's really for a kid.
    // Nullable: most events (standalone family events, most meals) have no
    // single owner. Drives the calendar's per-member color-coding.
    assignedMemberId: text("assigned_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    googleEventId: text("google_event_id"), // null until first pushed, or set when pulled from Google
    googleUpdatedAt: text("google_updated_at"), // Google's own "updated" timestamp of the version we last read or wrote; the same one again is no news
    googleSnapshot: text("google_snapshot"), // JSON of the version Google and Home CMS last agreed on (lib/calendar/eventContent.ts): a side that differs from it has changed
    fromGoogle: integer("from_google").notNull().default(0), // 1 when the event was made in Google, not here
    deletedAt: text("deleted_at"), // soft delete — distinguishes a Google-side cancellation / pending local delete from "never existed" during conflict resolution
    updatedAt: text("updated_at").default(sql`(datetime('now'))`),
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    sourceIdx: index("calendar_events_source_idx").on(table.sourceType, table.sourceId),
    startIdx: index("calendar_events_start_idx").on(table.startAt),
    // SQLite treats multiple NULLs as distinct in a unique index, so any
    // number of not-yet-synced rows (googleEventId null) coexist fine.
    googleEventIdx: uniqueIndex("calendar_events_google_event_idx").on(table.googleEventId),
  }),
);

// A one-off, non-reward-bearing to-do — distinct from chores because chores
// are inherently reward-bearing (see getBalance/resolveReward, which assume
// every completion has a rewardType/rewardAmount) and gamified for kids;
// tasks are the plain "pick up dry cleaning" adult-facing to-do, with no
// ledger implications. No recurrence field for v1 (explicitly out of
// scope) — add it later the way chore_assignments added recurrence, not
// speculatively now.
export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  dueAt: text("due_at"), // nullable ISO datetime — no due date means it just doesn't render on the calendar
  assignedMemberId: text("assigned_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  completedAt: text("completed_at"), // nullable, null = open — no append-only ledger needed since there's no reward history to preserve
  createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

// Per (owner user, Google calendar) polling cursor for bidirectional sync.
// Scoped to a user because googleRefreshToken lives on users, not
// household-wide — whoever links Google Calendar first becomes the sync
// owner (no separate settings UI for this in v1).
export const googleCalendarSyncState = sqliteTable(
  "google_calendar_sync_state",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    googleCalendarId: text("google_calendar_id").notNull(), // settings.GCAL_SYNC_CALENDAR_ID while sync is on
    syncToken: text("sync_token"), // Google's incremental cursor; null forces a full sync
    lastPolledAt: text("last_polled_at"),
    lastFullSyncAt: text("last_full_sync_at"), // last read of the whole window: once a day, and when Google no longer takes the syncToken (410 Gone)
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    ownerCalendarUnique: uniqueIndex("gcal_sync_state_unique").on(
      table.ownerUserId,
      table.googleCalendarId,
    ),
  }),
);

// Small audit trail for last-write-wins sync conflicts — makes "where did my
// edit go" debuggable instead of invisible when both sides changed an event
// between polls.
export const calendarSyncConflicts = sqliteTable("calendar_sync_conflicts", {
  id: text("id").primaryKey(),
  calendarEventId: text("calendar_event_id")
    .notNull()
    .references(() => calendarEvents.id, { onDelete: "cascade" }),
  resolvedAt: text("resolved_at").default(sql`(datetime('now'))`),
  keptSide: text("kept_side").notNull(), // 'local' | 'google'
  discardedSnapshot: text("discarded_snapshot").notNull(), // JSON: {title, startAt, endAt} of the losing side, for debugging
});

// One row per family member's calendar UI preferences — which view they
// land on and which item kinds are shown by default. Attributed to
// family_members.id (not users.id) per the project's attribution
// convention, even though only login-linked members can actually set one.
export const calendarViewPreferences = sqliteTable(
  "calendar_view_preferences",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }),
    defaultView: text("default_view").notNull().default("week"), // 'day' | 'week' | 'month' | 'agenda'
    filterEvents: integer("filter_events").notNull().default(1),
    filterMeals: integer("filter_meals").notNull().default(1),
    filterTasks: integer("filter_tasks").notNull().default(1),
    // Off by default — chores mostly live on their own dedicated page, not
    // the main calendar.
    filterChores: integer("filter_chores").notNull().default(0),
    updatedAt: text("updated_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    memberUnique: uniqueIndex("calendar_view_preferences_member_unique").on(table.memberId),
  }),
);

// The dashboard widget system's static catalog — what widgets exist at
// all, seeded once, not user-editable. Deliberately split from
// dashboard_layouts/dashboard_layout_widgets below so a future
// drag-and-drop UI only ever needs to add rows/columns to the join table,
// never touch this one.
export const dashboardWidgetDefinitions = sqliteTable("dashboard_widget_definitions", {
  id: text("id").primaryKey(), // e.g. 'calendar_summary' | 'clock' | 'weather' | 'upcoming_chores'
  label: text("label").notNull(),
  defaultWidthCols: integer("default_width_cols").notNull().default(1),
  defaultHeightRows: integer("default_height_rows").notNull().default(1),
  configSchemaVersion: integer("config_schema_version").notNull().default(1),
});

// One row per member's dashboard (v1: always exactly the auto-provisioned
// "default" layout — no UI to create additional named layouts yet, but the
// schema doesn't preclude it).
export const dashboardLayouts = sqliteTable(
  "dashboard_layouts",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("default"),
    isActive: integer("is_active").notNull().default(1),
    createdAt: text("created_at").default(sql`(datetime('now'))`),
    updatedAt: text("updated_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    memberNameUnique: uniqueIndex("dashboard_layouts_member_name_unique").on(table.memberId, table.name),
  }),
);

// Which widgets are on a layout, and where: gridX/gridY/widthCols/heightRows
// on the grid (null until the first save), sortOrder on a phone.
export const dashboardLayoutWidgets = sqliteTable("dashboard_layout_widgets", {
  id: text("id").primaryKey(),
  layoutId: text("layout_id")
    .notNull()
    .references(() => dashboardLayouts.id, { onDelete: "cascade" }),
  widgetDefinitionId: text("widget_definition_id")
    .notNull()
    .references(() => dashboardWidgetDefinitions.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  gridX: integer("grid_x"),
  gridY: integer("grid_y"),
  widthCols: integer("width_cols"),
  heightRows: integer("height_rows"),
  configJson: text("config_json"), // nullable JSON, e.g. weather widget's location override
});

// In-app notifications — bell dropdown only, no push infra. memberId is
// who the notification is FOR (not who triggered it). type is an open
// string (not DB-constrained to an enum), matching the lists.icon
// precedent for extensibility as new event types get added. sourceType/
// sourceId is the same polymorphic-pointer pattern as calendar_events —
// no DB FK, app-layer only — pointing at whatever row the notification is
// about (a chore_completion, a bank_transaction, ...), purely so the UI
// can navigate there; nothing depends on it for referential integrity the
// way calendar_events' materialization does.
export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // NotificationType in @home-cms/shared, not enforced here
    title: text("title").notNull(),
    body: text("body"),
    linkHref: text("link_href"), // nullable — where clicking the notification navigates
    sourceType: text("source_type"),
    sourceId: text("source_id"),
    readAt: text("read_at"), // nullable, null = unread
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    memberReadIdx: index("notifications_member_read_idx").on(table.memberId, table.readAt),
    createdIdx: index("notifications_created_idx").on(table.createdAt),
  }),
);

// Which kinds of notification a member chose to get or not to get. Only choices are stored: without a row, the kind's
// default in @home-cms/shared applies.
export const notificationPreferences = sqliteTable(
  "notification_preferences",
  {
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // NotificationType
    enabled: integer("enabled").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.memberId, table.type] }),
  }),
);

// Per-member UI layout preferences — currently just nav orientation
// (vertical sidebar vs. horizontal bottom bar). Kept as its own small
// table rather than folded into calendar_view_preferences, since that
// table's name and existing columns are calendar-specific; this is
// intentionally the place future non-calendar per-member UI prefs land.
export const uiPreferences = sqliteTable("ui_preferences", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => familyMembers.id, { onDelete: "cascade" }),
  // 'auto' follows viewport orientation (portrait -> horizontal bottom bar,
  // landscape -> vertical sidebar) via CSS, no JS orientation detection
  // needed. 'vertical'/'horizontal' force that layout regardless of
  // orientation.
  navOrientation: text("nav_orientation").notNull().default("auto"), // 'auto' | 'vertical' | 'horizontal'
});

// General-purpose lists (packing, wishlist, grocery extras, ...) —
// deliberately kept SEPARATE from the computed weekly shopping list
// (lib/shopping/aggregate.ts), not merged into one concept. The shopping
// list's whole value is zero-maintenance: it's recomputed live from
// meal-plan ingredients with no stored rows to go stale. Converting it to
// stored list_items would mean reconciling live-computed ingredients
// against manually-added extras and existing checked state every time the
// meal plan changes — real complexity for a merge nobody asked for. A
// household that wants a manual grocery-extras list can just create one of
// these; "icon" (not a closed type enum) distinguishes kinds visually
// (🛒/🧳/🎁), the same flexible-identifier pattern chores/rewards use.
export const lists = sqliteTable("lists", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon"),
  active: integer("active").notNull().default(1), // archive without losing history
  createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

export const listItems = sqliteTable(
  "list_items",
  {
    id: text("id").primaryKey(),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }), // an item is meaningless without its list
    label: text("label").notNull(),
    checked: integer("checked").notNull().default(0), // 0|1
    sortOrder: integer("sort_order").notNull().default(0),
    addedByMemberId: text("added_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    listIdx: index("list_items_list_idx").on(table.listId),
  }),
);

// A question the family votes on. Open until a manager ends it or `closesAt` passes; nothing has to run at that moment,
// since open or closed is worked out when it is read.
export const polls = sqliteTable("polls", {
  id: text("id").primaryKey(),
  question: text("question").notNull(),
  closesAt: text("closes_at"), // ISO datetime, UTC; null = until someone ends it
  closedAt: text("closed_at"), // ISO datetime, UTC; set when a manager ends it early
  createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull(), // ISO datetime, UTC
});

export const pollOptions = sqliteTable(
  "poll_options",
  {
    id: text("id").primaryKey(),
    pollId: text("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    label: text("label").notNull(), // a recipe's name when the poll started, so the result still reads right without it
    sortOrder: integer("sort_order").notNull().default(0),
    recipeId: text("recipe_id").references(() => recipes.id, { onDelete: "set null" }),
  },
  (table) => ({
    pollIdx: index("poll_options_poll_idx").on(table.pollId),
  }),
);

// Who may vote, and what they voted: one row per person and poll, so nobody can have two votes.
export const pollVoters = sqliteTable(
  "poll_voters",
  {
    pollId: text("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }),
    optionId: text("option_id").references(() => pollOptions.id, { onDelete: "set null" }), // null = hasn't voted
  },
  (table) => ({
    pk: primaryKey({ columns: [table.pollId, table.memberId] }),
    memberIdx: index("poll_voters_member_idx").on(table.memberId),
  }),
);

// Family photos for the kitchen screen's slideshow. The files are in uploads/photos (lib/images/uploads.ts) and are only
// served to someone signed in or a paired screen, unlike recipe images and avatars.
export const photos = sqliteTable("photos", {
  id: text("id").primaryKey(),
  fileName: text("file_name").notNull(),
  takenAt: text("taken_at"), // ISO datetime, UTC; the web app sends the file's own date; null = not known
  hidden: integer("hidden").notNull().default(0), // 0|1; kept, but left out of the slideshow
  addedByMemberId: text("added_by_member_id").references(() => familyMembers.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull(), // ISO datetime, UTC
});

// Checked-state overlay for the computed weekly shopping list
// (lib/shopping/aggregate.ts). The list itself stays live-computed from
// meal_plan_entries -> ingredients -> ingredient_catalog with no stored
// line-item rows; this table stores only which catalog items are currently
// ticked for a given week so ticks survive reloads, meal-plan edits, and
// sync across household devices. Unticking deletes the row. Scoped by
// week_start (not meal_plans.id) to match kids_picks and avoid creating a
// meal plan as a side effect of viewing or ticking the list.
export const shoppingListChecks = sqliteTable(
  "shopping_list_checks",
  {
    id: text("id").primaryKey(), // uuid
    weekStart: text("week_start").notNull(), // ISO date, Monday (YYYY-MM-DD)
    catalogId: text("catalog_id")
      .notNull()
      .references(() => ingredientCatalog.id, { onDelete: "cascade" }),
    checkedByMemberId: text("checked_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    checkedAt: text("checked_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    weekCatalogUnique: uniqueIndex("shopping_list_checks_week_catalog_unique").on(
      table.weekStart,
      table.catalogId,
    ),
  }),
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value"),
});

// Persisted execution state for code-defined background jobs (calendar sync,
// clean-up, and future scheduled backups). Job definitions and schedules live
// in code (lib/jobs/registry.ts); this table stores only the latest run state
// so missed runs can be caught up once on restart and admins can inspect runs
// in Settings.
export const scheduledJobs = sqliteTable("scheduled_jobs", {
  id: text("id").primaryKey(),
  lastStatus: text("last_status"), // 'running' | 'success' | 'skipped' | 'failed' | null
  lastStartedAt: text("last_started_at"), // ISO datetime, UTC
  lastFinishedAt: text("last_finished_at"), // ISO datetime, UTC
  lastDurationMs: integer("last_duration_ms"),
  lastSummary: text("last_summary"),
  lastError: text("last_error"),
  updatedAt: text("updated_at").default(sql`(datetime('now'))`),
});

// Paired kitchen screens. A screen isn't a person, so it is neither a user nor a family member. Only the SHA-256 hash
// of its cookie is stored, null until it is paired. Removing a screen deletes its row, which ends its access at once.
export const devices = sqliteTable("devices", {
  id: text("id").primaryKey(), // uuid
  name: text("name").notNull(),
  tokenHash: text("token_hash").unique(), // SHA-256 hex; null until paired
  addedByMemberId: text("added_by_member_id").references(() => familyMembers.id, {
    onDelete: "set null",
  }),
  lastSeenAt: text("last_seen_at"), // ISO datetime, UTC
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});

// Short-lived, single-use pairing credentials (6-char Crockford Base32 code
// and random link token). Both are stored only as SHA-256 hashes; consumedAt
// is set atomically inside a transaction on the first successful pair.
export const devicePairingCodes = sqliteTable(
  "device_pairing_codes",
  {
    id: text("id").primaryKey(), // uuid
    deviceId: text("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull().unique(), // SHA-256 hex of normalized 6-char code
    linkTokenHash: text("link_token_hash").notNull().unique(), // SHA-256 hex of random link token
    expiresAt: text("expires_at").notNull(), // ISO datetime, createdAt + 10 min
    consumedAt: text("consumed_at"), // nullable ISO datetime
    createdAt: text("created_at").default(sql`(datetime('now'))`),
  },
  (table) => ({
    deviceIdx: index("device_pairing_codes_device_idx").on(table.deviceId),
  }),
);

// What an AI assistant signs in with. It acts as one family member, and never with more rights than that member's
// login has now. Only the SHA-256 hash of the secret is stored. Disconnecting sets revokedAt and clears the hash; the row
// stays for as long as the activity log can still name it (lib/jobs/cleanup.ts).
export const mcpConnections = sqliteTable(
  "mcp_connections",
  {
    id: text("id").primaryKey(), // uuid
    memberId: text("member_id")
      .notNull()
      .references(() => familyMembers.id, { onDelete: "cascade" }), // whose rights it has
    createdByMemberId: text("created_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    permissions: text("permissions").notNull(), // JSON AssistantPermission[]
    tokenHash: text("token_hash").unique(), // SHA-256 hex; null once revoked
    lastUsedAt: text("last_used_at"), // ISO datetime, UTC
    revokedAt: text("revoked_at"), // ISO datetime, UTC
    createdAt: text("created_at").notNull(), // ISO datetime, UTC
  },
  (table) => ({
    memberIdx: index("mcp_connections_member_idx").on(table.memberId),
  }),
);

// What assistants changed, newest kept (90 days or 1,000 rows, lib/jobs/cleanup.ts). Reads aren't logged. The
// connection's name is copied, so an entry still says who made it after the connection or its member is gone.
export const assistantActions = sqliteTable(
  "assistant_actions",
  {
    id: text("id").primaryKey(), // uuid
    connectionId: text("connection_id").references(() => mcpConnections.id, { onDelete: "set null" }),
    connectionName: text("connection_name").notNull(),
    memberId: text("member_id").references(() => familyMembers.id, { onDelete: "set null" }),
    tool: text("tool").notNull(), // e.g. 'add_list_items'
    summary: text("summary").notNull(),
    createdAt: text("created_at").notNull(), // ISO datetime, UTC
  },
  (table) => ({
    createdIdx: index("assistant_actions_created_idx").on(table.createdAt),
    connectionIdx: index("assistant_actions_connection_idx").on(table.connectionId),
  }),
);

export type User = typeof users.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
export type NewRecipe = typeof recipes.$inferInsert;
export type IngredientCatalogItem = typeof ingredientCatalog.$inferSelect;
export type IngredientGroupRow = typeof ingredientGroups.$inferSelect;
export type IngredientGroupMembership = typeof ingredientGroupMemberships.$inferSelect;
export type Ingredient = typeof ingredients.$inferSelect;
export type RecipeComponent = typeof recipeComponents.$inferSelect;
export type MealRating = typeof mealRatings.$inferSelect;
export type MealPlan = typeof mealPlans.$inferSelect;
export type MealPlanEntry = typeof mealPlanEntries.$inferSelect;
export type FamilyMember = typeof familyMembers.$inferSelect;
export type MemberAvoidance = typeof memberAvoidances.$inferSelect;
export type KidsPick = typeof kidsPicks.$inferSelect;
export type Chore = typeof chores.$inferSelect;
export type NewChore = typeof chores.$inferInsert;
export type ChoreAssignment = typeof choreAssignments.$inferSelect;
export type ChoreCompletion = typeof choreCompletions.$inferSelect;
export type Reward = typeof rewards.$inferSelect;
export type BankTransaction = typeof bankTransactions.$inferSelect;
export type CalendarEvent = typeof calendarEvents.$inferSelect;
export type NewCalendarEvent = typeof calendarEvents.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type GoogleCalendarSyncState = typeof googleCalendarSyncState.$inferSelect;
export type CalendarSyncConflict = typeof calendarSyncConflicts.$inferSelect;
export type CalendarViewPreference = typeof calendarViewPreferences.$inferSelect;
export type DashboardWidgetDefinition = typeof dashboardWidgetDefinitions.$inferSelect;
export type DashboardLayout = typeof dashboardLayouts.$inferSelect;
export type DashboardLayoutWidget = typeof dashboardLayoutWidgets.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type UiPreference = typeof uiPreferences.$inferSelect;
export type List = typeof lists.$inferSelect;
export type ListItem = typeof listItems.$inferSelect;
export type ShoppingListCheck = typeof shoppingListChecks.$inferSelect;
export type ScheduledJobRow = typeof scheduledJobs.$inferSelect;
export type Device = typeof devices.$inferSelect;
export type DevicePairingCode = typeof devicePairingCodes.$inferSelect;
export type McpConnectionRow = typeof mcpConnections.$inferSelect;
export type AssistantActionRow = typeof assistantActions.$inferSelect;

export const SETTING_KEYS = {
  HOUSEHOLD_NAME: "household_name",
  KIDS_MODE_PIN_HASH: "kids_mode_pin_hash",
  COMPLEXITY_WEEKDAY_MAX: "complexity_weekday_max",
  COMPLEXITY_WEEKEND_MAX: "complexity_weekend_max",
  NUTRITION_GOALS: "nutrition_goals",
  GCAL_ENABLED: "gcal_enabled", // '1' while two-way sync is on
  GCAL_SYNC_USER_ID: "gcal_sync_user_id", // whose Google account two-way sync uses: the admin who turned it on
  GCAL_SYNC_CALENDAR_ID: "gcal_sync_calendar_id", // the calendar two-way sync uses, in that account
  GCAL_SYNC_TIME_ZONE: "gcal_sync_time_zone", // the household time zone the synced events were last written in
  GCAL_CALENDAR_ID: "gcal_calendar_id", // where the planner publishes dinners, in the account of whoever publishes
  GCAL_MEAL_TIME: "gcal_meal_time",
  GCAL_PREP_REMINDER_MINS: "gcal_prep_reminder_minutes",
  HOUSEHOLD_TIMEZONE: "household_timezone", // IANA tz name, e.g. "America/Chicago"
  HOUSEHOLD_LOCATION: "household_location", // US ZIP code (e.g. "60614") — geocoded to lat/lon via Zippopotam.us (no key) for the weather widget's forecast; plain text, no key needed
  UNIT_TEMPERATURE: "unit_temperature", // 'fahrenheit' | 'celsius', default 'fahrenheit'
  UNIT_CURRENCY: "unit_currency", // ISO 4217 code (e.g. "USD"), default 'USD' — passed to Intl.NumberFormat, not a closed enum
  TIME_FORMAT: "time_format", // '12h' | '24h', default '12h'
  GEMINI_API_KEY_ENC: "gemini_api_key_encrypted",
  GEMINI_API_KEY_IV: "gemini_api_key_iv",
  OPENAI_API_KEY_ENC: "openai_api_key_encrypted",
  OPENAI_API_KEY_IV: "openai_api_key_iv",
  ANTHROPIC_API_KEY_ENC: "anthropic_api_key_encrypted",
  ANTHROPIC_API_KEY_IV: "anthropic_api_key_iv",
  AI_ACTIVE_PROVIDER: "ai_active_provider", // 'gemini' | 'openai' | 'anthropic', default 'gemini' to preserve pre-existing behavior
  PEXELS_API_KEY_ENC: "pexels_api_key_encrypted",
  PEXELS_API_KEY_IV: "pexels_api_key_iv",
  GOOGLE_OAUTH_CLIENT_ID_ENC: "google_oauth_client_id_encrypted",
  GOOGLE_OAUTH_CLIENT_ID_IV: "google_oauth_client_id_iv",
  GOOGLE_OAUTH_CLIENT_SECRET_ENC: "google_oauth_client_secret_encrypted",
  GOOGLE_OAUTH_CLIENT_SECRET_IV: "google_oauth_client_secret_iv",
  SMTP_HOST: "smtp_host",
  SMTP_PORT: "smtp_port",
  SMTP_USER: "smtp_user",
  SMTP_FROM: "smtp_from",
  SMTP_SECURE: "smtp_secure",
  SMTP_PASSWORD_ENC: "smtp_password_encrypted",
  SMTP_PASSWORD_IV: "smtp_password_iv",
  RUM_ENABLED: "rum_enabled",
  RUM_APPLICATION_ID: "rum_application_id",
  RUM_CLIENT_TOKEN: "rum_client_token",
  RUM_SITE: "rum_site",
  CUSTOM_CODE: "custom_code", // HTML (scripts, styles) an admin adds to every page; never log it
  THEME: "theme", // JSON: ThemeSettingsSchema in @home-cms/shared; missing = the default theme
  IDLE_SCREEN: "idle_screen", // JSON: IdleScreenSettingsSchema in @home-cms/shared; missing = the defaults
  SETUP_COMPLETE: "setup_complete",
  ONBOARDING_HIDDEN: "onboarding_hidden", // '1' once the "Finish setting up" card on Home is finished, or an admin hides it
  BACKUP_ENABLED: "backup_enabled", // '1' | '0', default '1'
  BACKUP_FREQUENCY: "backup_frequency", // 'hourly' | 'daily' | 'weekly', default 'daily'
  BACKUP_RETENTION_COUNT: "backup_retention_count", // integer string 1..90, default '7'
  BACKUP_DESTINATION_DIR: "backup_destination_dir", // optional absolute path override; empty = default backups/ or BACKUP_DIR env
  UPDATE_CHECK_ENABLED: "update_check_enabled", // '1' | '0', default '1'
  UPDATE_CHECK_STATE: "update_check_state", // JSON cache of the latest GitHub release check (no secrets)
  LAST_ANNOUNCED_VERSION: "last_announced_version", // the newest version that admins were told about
  LAST_RUN_VERSION: "last_run_version", // the app version at the last start, to notice an update
} as const;

export const DEFAULT_SETTINGS: Array<{ key: string; value: string }> = [
  { key: SETTING_KEYS.HOUSEHOLD_NAME, value: "Our Family" },
  { key: SETTING_KEYS.COMPLEXITY_WEEKDAY_MAX, value: "2" },
  { key: SETTING_KEYS.COMPLEXITY_WEEKEND_MAX, value: "4" },
  {
    key: SETTING_KEYS.NUTRITION_GOALS,
    value: JSON.stringify({
      vegetable_per_week: 5,
      protein_per_week: 4,
      grain_per_week: 5,
    }),
  },
  { key: SETTING_KEYS.GCAL_ENABLED, value: "0" },
  { key: SETTING_KEYS.GCAL_CALENDAR_ID, value: "primary" },
  { key: SETTING_KEYS.GCAL_MEAL_TIME, value: "18:30" },
  { key: SETTING_KEYS.GCAL_PREP_REMINDER_MINS, value: "30" },
  { key: SETTING_KEYS.HOUSEHOLD_TIMEZONE, value: "UTC" },
  { key: SETTING_KEYS.UNIT_TEMPERATURE, value: "fahrenheit" },
  { key: SETTING_KEYS.UNIT_CURRENCY, value: "USD" },
  { key: SETTING_KEYS.TIME_FORMAT, value: "12h" },
  { key: SETTING_KEYS.SETUP_COMPLETE, value: "0" },
  { key: SETTING_KEYS.BACKUP_ENABLED, value: "1" },
  { key: SETTING_KEYS.BACKUP_FREQUENCY, value: "daily" },
  { key: SETTING_KEYS.BACKUP_RETENTION_COUNT, value: "7" },
  { key: SETTING_KEYS.BACKUP_DESTINATION_DIR, value: "" },
  { key: SETTING_KEYS.UPDATE_CHECK_ENABLED, value: "1" },
];
