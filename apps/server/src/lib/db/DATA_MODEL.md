# Data Model

This document is the authoritative map of every table in `schema.ts`: what it's for, what's
first-class vs. an attribute of something else, and how entities relate. Read this before adding a
table or column — see the "Principles" section below and root `AGENTS.md`'s "Data architecture is
a first-class design concern" section for the process to follow.

## Principles

- **`users` vs `family_members` attribution.** `users` is login/auth only (username, password
  hash, role, Google refresh token). `family_members` is the household roster (name, icon, avatar
  color, avoidances, reward preference) and is the first-class identity almost every feature
  attributes to. A `family_members` row optionally links to a `users` row via `userId` (nullable —
  most `family_members` rows, i.e. kids, have no login). **When attributing "who did/owns X,"
  reference `family_members.id`, never `users.id` directly** — the only tables that reference
  `users.id` are auth-adjacent: `refresh_tokens`, `password_reset_tokens`,
  `google_calendar_sync_state.ownerUserId` (scoped to a user because `googleRefreshToken` lives on
  `users`), and `meal_plans.createdBy` (a pre-existing exception, not a pattern to repeat).
- **Balances and ratings are computed live, never stored.** A member's points/currency balance is
  always `SUM(chore_completions.rewardAmount) + SUM(bank_transactions.amount)`, computed at read
  time — there is no `balance` column anywhere. A recipe's average rating is computed the same way
  from `meal_ratings` rows. This avoids drift between a cached total and the ledger that produced
  it; don't add a stored aggregate column as a "fast path" without a strong reason, since it
  reintroduces exactly the class of bug this pattern avoids.
- **Migrations run through `updateDatabase()`** (`update-database.ts`), not Drizzle's `migrate()`. SQLite ignores
  `PRAGMA foreign_keys=OFF` inside a transaction, so under Drizzle's runner a migration that rebuilds a table deletes
  every row that cascades from it. Ours turns foreign keys off first, checks the links before committing, and saves a
  copy to `backups/` beside the database.
- **The SQLite `ALTER TABLE` `ON DELETE` gotcha.** A column added to an existing table via `ALTER
  TABLE ... ADD COLUMN ... REFERENCES ...` can silently fail to get its `ON DELETE` action
  enforced — this codebase has been bitten by it once already. Every new FK, whether added via a
  fresh `CREATE TABLE` or an `ALTER TABLE`, must be verified with a real delete-path test (delete
  the referenced row, assert the referencing row's behavior actually matches what `schema.ts`
  declares) before being considered done — not just eyeballed in the generated migration SQL.
- **Prefer extending an existing table/relationship over inventing a parallel one.** E.g. don't add
  a second "who did this" column when `family_members.id` attribution already exists on the table;
  don't add a new join table when an existing one could carry an extra column instead.

## Identity

- **`users`** — login/auth identity only: `username`, `passwordHash`, `role` (`admin`|`family_manager`|`household_member`|`child`, see `ROLES` in shared; `child` is limited to `lib/auth/child-calls.ts`),
  optional `email`/`avatarUrl`/`googleRefreshToken`. Not referenced by feature data. `sessionVersion` goes up when all
  of the user's sessions are ended; an access token holds the number it was made with, so older ones are refused.
- **`family_members`** — the household roster; the first-class identity for authorship/assignment
  across the app. `avatarColor` (default `#6366f1`), `icon`, and optional `avatarUrl` (uploaded
  member photo stored under `uploads/members/`) back every avatar rendering and the chores page's
  per-person color-coding. `userId` (nullable) links to a login. `rewardPreference`
  (`points`|`currency`, nullable) resolves which currency a chore completion pays out in. `birthday`
  (nullable, `'MM-DD'`, no year — age isn't needed and this avoids storing DOB) powers the
  dashboard's `birthdays` widget (`lib/family/getUpcomingBirthdays.ts`).
- **`refresh_tokens`** / **`password_reset_tokens`** — session/reset-flow support for `users`.
  Reset tokens are stored hashed (SHA-256) unlike refresh tokens, since reset links sit in email
  inboxes indefinitely and a DB leak alone shouldn't be enough to replay one.
- **`devices`** / **`device_pairing_codes`** — kitchen screens paired with a setup link, which
  work in kiosk mode without a user login. A screen is not a person: it has no `users` or
  `family_members` row and is never recorded as who did something. A chore ticked on one is recorded
  for the family member whose chore it is, or who was picked; a reward redeemed there
  records no approver (`recordedByMemberId` is `NULL`). `devices` stores only the SHA-256 `tokenHash` of the screen's cookie
  (null until paired), `addedByMemberId` → `family_members.id` (`ON DELETE SET NULL`; the screen's Home
  shows this member's widgets), `lastSeenAt` and `createdAt`. Removing a screen deletes the row. `device_pairing_codes` stores short-lived (10-minute),
  single-use pairing credentials referencing `devices.id` (`ON DELETE CASCADE`) as SHA-256 hashes of
  the normalized 6-character Crockford Base32 code (`codeHash`) and random link token (`linkTokenHash`);
  `consumedAt` is set atomically on first use. A tablet can also ask first and be approved (`lib/auth/pair-requests.ts`): that
  request lives in memory, and only an approval writes these two rows. `requireAuth` refuses screens, so a route
  only accepts one if it opts in with `requireAuthOrDevice`; `screen-access.test.ts` lists those routes.
  Cleared by `factoryResetFull()`.

- **`mcp_connections`**: what an AI assistant signs in with (MCP). First-class, because the activity log refers to it. It acts
  as `memberId` → `family_members.id` (`ON DELETE CASCADE`), and only for a member with a login, because its rights are capped at that
  login's current role on every request (`lib/mcp/connections.ts`). `createdByMemberId` (`ON DELETE SET NULL`) is who made it.
  `permissions` is a JSON array of `ASSISTANT_PERMISSIONS`. `tokenHash` is the SHA-256 of the secret, which is shown once.
  Disconnecting sets `revokedAt` and clears `tokenHash`. So does deleting a login, resetting its password or signing it out everywhere, for the connections
  that act as that member and the ones they made for others; lowering a role ends only the latter. The clean-up job removes the
  row 90 days later.
- **`assistant_actions`**: what assistants changed, one row per change; reads aren't logged. `connectionId` →
  `mcp_connections.id` and `memberId` → `family_members.id` are both `ON DELETE SET NULL`, and `connectionName` is copied, so an entry
  outlives the connection and the member. The clean-up job keeps 90 days and at most 1,000 rows. Both tables are emptied by
  either reset, since they go with the family members.

## Recipes

- **`recipes`** — first-class. `createdByMemberId` (nullable — AI-generated recipes have no human
  author) attributes authorship to `family_members`.
- **`ingredient_catalog`** — a shared, app-wide reference list of ingredient names (not
  household-scoped). `nameNormalized` is the dedup key.
- **`ingredient_groups`** — allergen and dietary groups (`dairy`, `eggs`, `peanuts`, `tree-nuts`,
  `shellfish`, `fish`, `gluten`, `soy`, `sesame`, `pork`, `beef`, `poultry`, `mushrooms`, `spicy`).
  `slug` is unique and stable across installs; `isAllergen` marks common allergens shown first and
  offered during setup.
- **`ingredient_group_memberships`** — many-to-many join table: **ingredient_catalog ↔
  ingredient_groups** (composite PK `(catalog_id, group_id)`, `ON DELETE CASCADE` on both sides).
  A group avoidance automatically covers every catalog ingredient linked here, including ingredients
  added later.
- **`recipe_components`** — sub-parts of a recipe (e.g. a swappable "protein" vs "glaze"), scoping
  ingredients into logical groups; not a join table, an attribute of a recipe's structure.
- **`ingredients`** — join table: **recipes ↔ ingredient_catalog**, optionally scoped to a
  `recipe_components` row. Extra fields: `quantity` (free text, e.g. "2 cups"), `optional`.
- **`meal_ratings`** — join table: **recipes ↔ family_members** (or generic "family" via the
  `ratedBy` text field when no specific member is recorded). Extra fields: `rating` (1-5), `notes`,
  `cookedOn`. Recipe average rating is computed live from this table (see Principles).
- **`member_avoidances`** — join table: **family_members ↔ `ingredient_catalog` or
  `ingredient_groups`** (nullable `catalogId` and `groupId` FKs with `onDelete: "restrict"` so
  deleting a food or group can never silently erase someone's allergy, plus a `CHECK` constraint
  ensuring at most one of `catalogId`/`groupId` is set). Partial unique indexes prevent duplicate
  `(member_id, catalog_id)` or `(member_id, group_id)` entries. `avoidanceValue` keeps a display
  snapshot for linked rows (backward compatibility) and holds the original typed text for legacy
  unmatched rows where both FKs are null — those rows are never dropped and are surfaced for review
  in the UI. Extra fields: `reason`, `severity` (`dislike`|`avoid`).
- **`kids_picks`** — join table: **recipes ↔ family_members**, scoped by `weekStart`. Records a
  kid's pick for a given week.

## Meal planning

- **`meal_plans`** — one row per household week (`weekStart`), `createdBy` → `users.id` (the one
  intentional exception to the family_members attribution rule, predating it).
- **`meal_plan_entries`** — join table: **meal_plans ↔ recipes** (recipe optional — `entryKind`
  `leftovers`/`freeform` entries have no recipe at all), plus a self-referencing
  `leftoverSourceEntryId` recording which prior entry a leftovers entry came from (nullable even
  for leftovers rows, since the source entry may later be deleted). Scoped to a `dayOfWeek` +
  `mealSlot`.

## Chores / gamification

- **`chores`** — first-class: the "what" and its reward config (`pointsValue`,
  `currencyValueCents` — **at least one must be set, enforced only in Zod, not the DB**; see Phase
  0.2b for the CHECK-constraint hardening tracked separately). Optional rotation fields
  (`rotationMode`: `'none'`|`'per_completion'`|`'weekly'`, `rotationIndex`, nullable
  `rotationAnchorDate` ISO `YYYY-MM-DD`) track turn-taking when 2+ members are assigned. The "who
  and when" deliberately does NOT live here — see `chore_assignments` — because the same chore
  (e.g. "Make bed") can be assigned to multiple people, each needing an independent schedule and
  completion history.
- **`chore_assignments`** — join table: **chores ↔ family_members**, one row per pair (unique
  index on `(choreId, memberId)`), carrying that pair's own `recurrence`
  (`once`|`daily`|`weekly`), `recurrenceDays` (JSON int[], weekly only), and `turnOrder` (integer
  sort order used for rotating chores). A chore with zero assignment rows is open to anyone.
  `active` pauses a schedule without losing its setup.
- **`chore_completions`** — append-only event log (not a join table, and not a pre-generated set of
  occurrences) of **chores ↔ family_members** completions. `rewardType`/`rewardAmount` are
  snapshotted at completion time (resolved from the completing member's `rewardPreference` against
  the chore's offered values), so a later edit to a chore's reward never rewrites history.
- **`rewards`** — first-class: the redeemable catalog, priced in one currency (`costType`,
  `cost`).
- **`bank_transactions`** — the ledger's debit side: **family_members ↔ optionally rewards**, plus
  a `recordedByMemberId` (which adult processed it). `memberId` is nullable despite being
  conceptually always required — SQLite enforces `NOT NULL` + `ON DELETE SET NULL` together
  inconsistently (the delete itself fails instead of nulling the column), so it can't be
  `.notNull()`. Covers redemptions, payouts, and manual corrections; balances are always computed
  live from this table + `chore_completions` (see Principles).

## Calendar

- **`calendar_events`** — the Google-sync-aware surface: meals, tasks, and standalone events.
  **Chores are deliberately excluded** — they never sync to Google, and the unified day/week view
  instead merges this table with a computed chore-occurrence overlay at read time.
  `sourceType`/`sourceId` is a polymorphic back-pointer (`null` = standalone event, or
  `'meal_plan_entry'`|`'task'`) generalizing the "optional link to one other table" precedent
  already established by `bank_transactions.rewardId`. **There is no DB-level FK across this
  polymorphic pair** — referential integrity for `sourceId` is an app-layer contract: every source
  table's delete path must also null/soft-delete its `calendar_events` row.
  `lib/calendar/materialize.ts` exports `deleteMaterializedCalendarEvents(sourceType, sourceId)`
  for exactly this, called from both `DELETE /api/tasks/[id]` and
  `DELETE /api/meal-plans/[planId]/entries/[id]` (covered by `materialize.test.ts`); any new
  source type added to `sourceType` must call it from that table's own delete path too.
  Before each sync `materializeCalendarEvents()` also brings the rows for meals and tasks in line with their source, so
  edits to those in Google are undone; only standalone events sync both ways. `googleSnapshot` is the content both sides last agreed on, and a
  side that differs from it has changed. Every event sent to Google carries its Home CMS id (`lib/calendar/eventContent.ts`),
  so it is recognised when the link is missing, and its own Google id, so a copy someone makes in Google isn't taken for it.
  `fromGoogle` marks events made in Google. `settings.gcal_sync_time_zone`
  is the zone the stored times were last written in: when the household's changes, the sync moves them
  (`followTimeZone`). `googleEventId` is cleared once Google has
  been told about a deletion, so a deleted row that still has one is waiting to be sent. `startAt`/`endAt` are the
  household's wall-clock time without an offset; times from Google are converted when they arrive.
  `deletedAt` is a soft delete distinguishing a
  Google-side cancellation / pending local delete from "never existed" during conflict resolution.
- **`tasks`** — first-class, one-off, non-reward-bearing to-dos (distinct from chores: chores are
  inherently reward-bearing and gamified; tasks are the plain adult "pick up dry cleaning"
  to-do with no ledger implications). No recurrence field in v1 — deferred, not speculatively
  added, the same way `chore_assignments` added recurrence after chores already existed.
- **`google_calendar_sync_state`** — one row per `(ownerUserId, googleCalendarId)`, the polling
  cursor for bidirectional sync. Scoped to a `users` row (not household-wide) because
  `googleRefreshToken` lives on `users`. Settings > Google Calendar turns sync on and stores whose account and which
  calendar it uses (`settings.gcal_sync_user_id` and `gcal_sync_calendar_id`, apart from `gcal_calendar_id`, which the
  planner publishes to). Choosing another calendar deletes the events that came from the old one (`fromGoogle`),
  unlinks the rest and clears this table (`lib/calendar/syncSettings.ts`). It is only a cursor: what has to be sent is
  decided by each event's `googleSnapshot`, so losing a row here loses no changes.
- **`calendar_sync_conflicts`** — audit trail of last-write-wins conflict resolutions against
  `calendar_events`, recording which side (`local`|`google`) was kept and a snapshot of the
  discarded side, so a surprising overwrite is debuggable instead of invisible. Rows are never deleted except with
  their event. The calendar's sync notice shows only the last 7 days (`lib/calendar/syncStatus.ts`), and each
  browser remembers what it dismissed.

## Polls

- **`polls`** — a question the family votes on, started by a manager. `createdByMemberId` is `set null`, so a poll outlives
  who started it. Whether it is open isn't stored: it is open while `closedAt` is null and `closesAt` (optional) hasn't
  passed, so no job has to end it. Both are ISO times in UTC.
- **`poll_options`** — its choices, in `sortOrder`. Cascades with the poll. `recipeId` (nullable, `set null`) says which recipe a
  choice stands for. `label` keeps the recipe's name from when the poll started, so a result outlives the recipe. Planning the
  winner makes an ordinary meal plan entry or calendar event, and the poll doesn't remember it. For another kind of choice,
  add a nullable reference here, and don't make a second kind of poll.
- **`poll_voters`** — who may vote and what they voted, one row per person and poll (the primary key), so nobody can vote
  twice. `optionId` is null until they vote. Cascades with the poll and with the family member, whose vote then no longer
  counts. What someone voted is sent to nobody but that person. `lib/polls/service.ts` leaves out the counts until the poll
  ends.

## Photos

- **`photos`** — family photos for the kitchen screen's slideshow, at most `PHOTO_LIMIT` because every backup holds them all.
  `fileName` is a file in `uploads/photos`, served only by `/api/photos/[id]/image` to a login or a paired screen, not
  publicly like recipe images. `hidden` keeps a photo but leaves it out of the slideshow, and out of a child's or a screen's
  reach. `addedByMemberId` is `set null`, so photos outlive who added them; then only managers can change them. Deleting a row
  goes through `deletePhoto` (`lib/photos/service.ts`), which deletes the file too. When the slideshow starts, and the night
  clock, are in the `idle_screen` setting.

## Lists

- **`lists`** / **`list_items`** — general-purpose, first-class lists (packing, wishlist, grocery
  extras). **Deliberately separate from the computed weekly shopping list** — the shopping list
  itself is still recomputed live from meal-plan ingredients in `lib/shopping/aggregate.ts`, so it
  never goes stale and never needs reconciliation against manually-added items. A household that
  wants a manual grocery-extras list just creates one of these instead. `icon` is a free-form
  string (not a closed enum), the same flexible-identifier pattern chores/rewards use.
- **`shopping_list_checks`** — checked-state overlay for the computed weekly shopping list
  (unique on `(week_start, catalog_id)`). Presence of a row means ticked; unticking deletes the row.
  Scoped by `week_start` (not `meal_plans.id`) to match `kids_picks` and avoid creating a meal plan
  as a side effect of viewing or ticking the list. `catalogId` → `ingredient_catalog.id`
  (`ON DELETE CASCADE`, so deleting an unused ingredient cleans up stale ticks automatically while
  renaming an ingredient keeps its tick). `checkedByMemberId` → `family_members.id`
  (`ON DELETE SET NULL`, household-wide tick survives if the member who ticked it is removed).
  `checkedAt` records when the item was last ticked. Cleared by `wipeHouseholdData()` on factory
  reset.

## Dashboard

- **`dashboard_widget_definitions`** — a static, seeded catalog of what widgets exist at all
  (`calendar_summary`, `upcoming_chores`, `clock`, `weather`, `meal_preview`, `family_balances`,
  `calendar_month`, `member_schedule`, `tasks_today`, `list_preview`, `birthdays`, `leaderboard`,
  `poll`, `nutrition`).
  Not user-editable. `defaultWidthCols`/`defaultHeightRows` seed a newly-added widget instance's
  initial grid size.
- **`dashboard_layouts`** — one row per family member (unique on `(memberId, name)`), auto-provisioned
  for every login-linked member at server boot (`lib/dashboard/provisionDefaultLayout.ts`, same
  idempotent-backfill pattern as `backfillAdminFamilyMembers`). Kids/members with no login never get
  one — there's no session to view a dashboard with.
- **`dashboard_layout_widgets`** — join table: **dashboard_layouts ↔ dashboard_widget_definitions**,
  carrying `gridX`/`gridY`/`widthCols`/`heightRows` (the real positioning signal, driving the
  `react-grid-layout` grid in `dashboard-grid.tsx`) plus `sortOrder`, the order in which a phone
  stacks the widgets. It follows the grid (left to right, top to bottom) until someone changes it on a phone, so
  one row covers both screen sizes. The editor saves a whole dashboard at once (`PUT /api/dashboard/layout`,
  matched by widget type), which keeps the row and `configJson` of every widget that stays.
  The older `PUT /api/dashboard/layout/reorder` resets the phone order to follow the grid. `configJson` holds per-instance config — its
  first real use is `list_preview`'s `{ listId }`, set via `PATCH /api/dashboard/layout/widgets/{id}`.
  Deliberately three separate tables rather than one, so the grid columns could be added purely
  additively (no schema migration needed when `react-grid-layout` was wired up) — that's exactly
  what happened here.

## Notifications

- **`notifications`** — what the bell shows in the web and phone apps, no push or email. `memberId` is who the
  notification is **for**, not who triggered it. `type` is a `NotificationType` (`NOTIFICATION_KINDS` in
  `@home-cms/shared` has each kind's label, lowest role and default), not enforced by the database. `sourceType`/`sourceId`
  say what it is about, with no FK: undoing a chore completion deletes its notifications in the same transaction. `readAt`
  nullable, null = unread. Two ways to be written:
  - Something happened (`emitNotification`, `notifyAllowed` in `lib/notifications/emit.ts`): chores, rewards, failed
    backups, failed calendar sync, updates.
  - Something is so now (`task_due`, `dinner_tonight` in `lib/notifications/current.ts`): brought in line with the tasks
    and the meal plan each time the member's notifications are read, so a finished or deleted task has none.

  The clean-up job deletes the first sort 30 days after they were read, or after 90 days unread.
- **`notification_preferences`** — which kinds a member turned on or off. PK `(memberId, type)`, cascades with the member.
  Without a row, the kind's default applies, so a new kind needs no backfill.
- **`ui_preferences`** — per-member UI layout preferences, currently just `navOrientation`
  (`auto` default — follows viewport orientation via CSS, portrait = bottom bar, landscape =
  sidebar — or a forced `vertical`|`horizontal` override). `memberId` is both PK and FK (one row
  per member, upserted). Kept separate from `calendar_view_preferences` since that table's
  name/columns are calendar-specific — this is where future non-calendar per-member UI prefs
  belong instead.

## Settings

- **`settings`** — a single key/value table (`SETTING_KEYS` constants + `DEFAULT_SETTINGS` seed
  array at the bottom of `schema.ts`). Encrypted secrets (Gemini/Pexels API keys, Google OAuth
  client credentials, SMTP password) are stored as `{KEY}_ENC`/`{KEY}_IV` pairs, encrypted via
  `lib/crypto.ts`'s AES-256-GCM `encryptSecret`/`decryptSecret` helpers. Any new provider-style
  secret should follow this exact ENC/IV pairing rather than inventing a new storage shape.
  `custom_code` holds HTML, scripts included, that the web app adds to its pages. It is stored and shown as typed, so only the
  admin-only `PATCH /api/settings` may write it. A data-only reset keeps it, a full reset removes it, and backups include it.
  `theme` is the household's look (Settings > Appearance) as JSON: background tone, accent, corners, and light, dark or auto.
  Only these choices are stored. The colours are worked out from them (`theme.ts` in `@home-cms/shared`), so a page never
  gets stored CSS.

## Scheduled jobs

- **`scheduled_jobs`** — latest execution state for each code-defined background job
  (`id` matches an entry in `lib/jobs/registry.ts`, e.g. `calendar-sync`, `cleanup`). Definitions
  and schedules stay in code (no user-written jobs); this table stores only `lastStatus`
  (`running`|`success`|`skipped`|`failed`), `lastStartedAt`, `lastFinishedAt`, `lastDurationMs`,
  `lastSummary`, and `lastError` so missed runs are caught up once on startup and stale `running`
  rows left by a crash are recovered on restart. No foreign keys. Cleared by `factoryResetFull()`
  and kept by `factoryResetDataOnly()`.

## Factory reset

`lib/db/factory-reset.ts` lists the tables each reset empties. **Reset data** empties every table the household fills
and turns two-way calendar sync off; it keeps logins, kitchen screens, settings and job state. **Factory reset** empties
everything except `dashboard_widget_definitions`, which is part of the app. A new table goes in one of the two lists:
`factory-reset.test.ts` fails until it does.

## Known soft spots

- `getUnifiedRange`'s chore-occurrence projection is a known approximation (chores only show as
  "due" on the literal current date regardless of which calendar day they're rendered under) —
  tracked as a Calendar-phase fix, not a data-model issue per se, but relevant here because it's a
  read-time computation over `chore_assignments`/`chore_completions`, the same tables described
  above.

Already fixed, kept here as the record of what was hardened and how to verify it holds:

- `chores.pointsValue`/`currencyValueCents` now has a DB-level
  `CHECK (points_value IS NOT NULL OR currency_value_cents IS NOT NULL)` (previously Zod-only) —
  see `drizzle/0010_chores_reward_check.sql` and `schema-hardening.test.ts`.
- `ingredients.catalogId`'s FK now explicitly declares `onDelete: "restrict"` (previously relied on
  SQLite's implicit default) — see `drizzle/0009_wandering_karen_page.sql` and
  `schema-hardening.test.ts`.
- The `calendar_events.sourceType/sourceId` cleanup contract above is now actually implemented for
  both existing source types, not just documented — see `materialize.test.ts`.
