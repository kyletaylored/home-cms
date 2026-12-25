---
title: Product Requirements Document
description: The internal engineering spec FamilyPlate was built from, kept here as a historical reference.
---

:::note
This is the internal build specification the team executed against, preserved here for
historical reference. For user-facing documentation, use the other sections in the sidebar —
this document describes how the system was built, not how to use it.
:::


**Version:** 4.0 | **Format:** Claude Code execution units | **Monorepo:** Turborepo + pnpm

---

## How to use this document

Each phase is a self-contained Claude Code session. Start each session with:

> _"You are working on FamilyPlate. Read CLAUDE.md, then implement [Phase N] of the PRD exactly as specified."_

Phases must be executed in order. Each phase lists its acceptance criteria — Claude Code must not proceed until all are met. Agent slash commands (e.g. `/project:db`) invoke specialist context defined in Part 5.

---

## Part 1 — Architecture & Repository

## 1.1 Product summary

FamilyPlate is a self-hosted family meal planning platform. A Docker image runs on any home PC or NAS and serves both a web UI and a REST API. A React Native mobile app connects to that server by URL and credentials. A combined Astro + Starlight site serves as both the marketing landing page and documentation portal.

## 1.2 Repository structure

Every directory and file listed below must exist after Phase 0. Files marked `[generated]` are produced by framework CLIs. Files marked `[Phase N]` are created in that phase.

```
familyplate/
├── .claude/
│   └── commands/
│       ├── db.md            [Phase 0] — Database agent
│       ├── api.md           [Phase 0] — API agent
│       ├── web.md           [Phase 0] — Web UI agent
│       ├── mobile.md        [Phase 0] — Mobile agent
│       ├── seed.md          [Phase 0] — Seed data agent
│       ├── test.md          [Phase 0] — Test agent
│       ├── docs.md          [Phase 0] — Documentation agent
│       └── review.md        [Phase 0] — Code review agent
├── apps/
│   ├── server/
│   │   ├── src/
│   │   │   ├── app/                   [generated] Next.js App Router
│   │   │   │   ├── (setup)/
│   │   │   │   │   └── setup/
│   │   │   │   │       └── page.tsx   [Phase 3]
│   │   │   │   ├── (auth)/
│   │   │   │   │   └── login/
│   │   │   │   │       └── page.tsx   [Phase 3]
│   │   │   │   ├── (app)/
│   │   │   │   │   ├── layout.tsx     [Phase 6]
│   │   │   │   │   ├── planner/
│   │   │   │   │   │   └── page.tsx   [Phase 6]
│   │   │   │   │   ├── recipes/
│   │   │   │   │   │   ├── page.tsx   [Phase 6]
│   │   │   │   │   │   ├── [id]/
│   │   │   │   │   │   │   └── page.tsx [Phase 6]
│   │   │   │   │   │   ├── new/
│   │   │   │   │   │   │   └── page.tsx [Phase 6]
│   │   │   │   │   │   └── generate/
│   │   │   │   │   │       └── page.tsx [Phase 6]
│   │   │   │   │   ├── shopping/
│   │   │   │   │   │   └── page.tsx   [Phase 6]
│   │   │   │   │   └── settings/
│   │   │   │   │       └── page.tsx   [Phase 6]
│   │   │   │   └── api/
│   │   │   │       ├── auth/
│   │   │   │       │   ├── login/route.ts      [Phase 3]
│   │   │   │       │   ├── logout/route.ts     [Phase 3]
│   │   │   │       │   ├── refresh/route.ts    [Phase 3]
│   │   │   │       │   └── me/route.ts         [Phase 3]
│   │   │   │       ├── recipes/
│   │   │   │       │   ├── route.ts            [Phase 4]
│   │   │   │       │   └── [id]/
│   │   │   │       │       ├── route.ts        [Phase 4]
│   │   │   │       │       └── ratings/
│   │   │   │       │           └── route.ts    [Phase 4]
│   │   │   │       ├── catalog/
│   │   │   │       │   └── route.ts            [Phase 4]
│   │   │   │       ├── meal-plans/
│   │   │   │       │   ├── route.ts            [Phase 4]
│   │   │   │       │   └── [planId]/
│   │   │   │       │       ├── route.ts        [Phase 4]
│   │   │   │       │       ├── entries/
│   │   │   │       │       │   ├── route.ts    [Phase 4]
│   │   │   │       │       │   └── [id]/
│   │   │   │       │       │       └── route.ts [Phase 4]
│   │   │   │       │       └── autofill/
│   │   │   │       │           └── route.ts    [Phase 5]
│   │   │   │       ├── shopping-list/
│   │   │   │       │   └── route.ts            [Phase 5]
│   │   │   │       ├── family-members/
│   │   │   │       │   ├── route.ts            [Phase 4]
│   │   │   │       │   └── [id]/
│   │   │   │       │       ├── route.ts        [Phase 4]
│   │   │   │       │       └── avoidances/
│   │   │   │       │           ├── route.ts    [Phase 4]
│   │   │   │       │           └── [avoidanceId]/
│   │   │   │       │               └── route.ts [Phase 4]
│   │   │   │       ├── kids-picks/
│   │   │   │       │   ├── route.ts            [Phase 4]
│   │   │   │       │   └── [id]/
│   │   │   │       │       └── route.ts        [Phase 4]
│   │   │   │       ├── ai/
│   │   │   │       │   └── generate/
│   │   │   │       │       └── route.ts        [Phase 5]
│   │   │   │       ├── calendar/
│   │   │   │       │   ├── sync/route.ts       [Phase 5]
│   │   │   │       │   └── list/route.ts       [Phase 5]
│   │   │   │       ├── settings/
│   │   │   │       │   ├── route.ts            [Phase 4]
│   │   │   │       │   └── gemini-key/
│   │   │   │       │       └── route.ts        [Phase 5]
│   │   │   │       └── health/
│   │   │   │           └── route.ts            [Phase 3]
│   │   │   ├── lib/
│   │   │   │   ├── db/
│   │   │   │   │   ├── client.ts               [Phase 2]
│   │   │   │   │   ├── schema.ts               [Phase 2]
│   │   │   │   │   ├── migrate.ts              [Phase 2]
│   │   │   │   │   ├── seed-catalog.ts         [Phase 2]
│   │   │   │   │   └── seed-recipes.ts         [Phase 2]
│   │   │   │   ├── auth/
│   │   │   │   │   ├── jwt.ts                  [Phase 3]
│   │   │   │   │   ├── password.ts             [Phase 3]
│   │   │   │   │   └── middleware.ts           [Phase 3]
│   │   │   │   ├── api/
│   │   │   │   │   ├── response.ts             [Phase 4]
│   │   │   │   │   └── errors.ts               [Phase 4]
│   │   │   │   ├── planner/
│   │   │   │   │   └── autofill.ts             [Phase 5]
│   │   │   │   ├── shopping/
│   │   │   │   │   └── aggregate.ts            [Phase 5]
│   │   │   │   ├── recipes/
│   │   │   │   │   └── filter-by-preferences.ts [Phase 5]
│   │   │   │   ├── ai/
│   │   │   │   │   ├── gemini.ts               [Phase 5]
│   │   │   │   │   └── prompt-builder.ts       [Phase 5]
│   │   │   │   └── calendar/
│   │   │   │       └── sync.ts                 [Phase 5]
│   │   │   └── components/
│   │   │       ├── ui/                         [generated] shadcn/ui components
│   │   │       ├── recipe-card.tsx             [Phase 6]
│   │   │       ├── planner-grid.tsx            [Phase 6]
│   │   │       ├── ingredient-autocomplete.tsx [Phase 6]
│   │   │       ├── complexity-badge.tsx        [Phase 6]
│   │   │       ├── avoidance-flag.tsx          [Phase 6]
│   │   │       └── nutrition-panel.tsx         [Phase 6]
│   │   ├── drizzle/                            [generated] migrations
│   │   ├── public/                             [generated]
│   │   ├── CLAUDE.md                           [Phase 0]
│   │   ├── next.config.ts                      [Phase 2]
│   │   ├── drizzle.config.ts                   [Phase 2]
│   │   ├── tailwind.config.ts                  [Phase 2]
│   │   └── package.json                        [Phase 0]
│   ├── mobile/
│   │   ├── app/
│   │   │   ├── connect.tsx                     [Phase 8]
│   │   │   ├── _layout.tsx                     [Phase 8]
│   │   │   ├── (tabs)/
│   │   │   │   ├── _layout.tsx                 [Phase 8]
│   │   │   │   ├── planner/
│   │   │   │   │   └── index.tsx               [Phase 9]
│   │   │   │   ├── recipes/
│   │   │   │   │   ├── index.tsx               [Phase 9]
│   │   │   │   │   ├── [id].tsx                [Phase 9]
│   │   │   │   │   ├── new.tsx                 [Phase 9]
│   │   │   │   │   └── generate.tsx            [Phase 9]
│   │   │   │   ├── shopping/
│   │   │   │   │   └── index.tsx               [Phase 9]
│   │   │   │   └── settings/
│   │   │   │       └── index.tsx               [Phase 9]
│   │   │   └── kids/
│   │   │       ├── _layout.tsx                 [Phase 10]
│   │   │       ├── browse.tsx                  [Phase 10]
│   │   │       └── picks.tsx                   [Phase 10]
│   │   ├── lib/
│   │   │   ├── api/
│   │   │   │   └── client.ts                   [Phase 8]
│   │   │   ├── cache/
│   │   │   │   └── local-cache.ts              [Phase 9]
│   │   │   └── hooks/
│   │   │       ├── use-tablet-layout.ts        [Phase 9]
│   │   │       └── use-api.ts                  [Phase 8]
│   │   ├── components/
│   │   │   ├── recipe-card.tsx                 [Phase 9]
│   │   │   ├── planner-grid.tsx                [Phase 9]
│   │   │   ├── complexity-badge.tsx            [Phase 9]
│   │   │   └── avoidance-flag.tsx              [Phase 9]
│   │   ├── CLAUDE.md                           [Phase 0]
│   │   ├── app.json                            [Phase 8]
│   │   └── package.json                        [Phase 0]
│   └── site/
│       ├── src/
│       │   ├── content/
│       │   │   └── docs/
│       │   │       ├── index.mdx               [Phase 11]
│       │   │       ├── getting-started/
│       │   │       │   ├── introduction.mdx    [Phase 11]
│       │   │       │   ├── requirements.mdx    [Phase 11]
│       │   │       │   └── quick-start.mdx     [Phase 11]
│       │   │       ├── self-hosting/
│       │   │       │   ├── docker-compose.mdx  [Phase 11]
│       │   │       │   ├── manual.mdx          [Phase 11]
│       │   │       │   ├── synology.mdx        [Phase 11]
│       │   │       │   ├── unraid.mdx          [Phase 11]
│       │   │       │   └── truenas-scale.mdx   [Phase 11]
│       │   │       ├── mobile-app/
│       │   │       │   ├── connecting.mdx      [Phase 11]
│       │   │       │   ├── ios.mdx             [Phase 11]
│       │   │       │   └── android.mdx         [Phase 11]
│       │   │       ├── features/
│       │   │       │   ├── recipe-library.mdx  [Phase 11]
│       │   │       │   ├── meal-planner.mdx    [Phase 11]
│       │   │       │   ├── kids-mode.mdx       [Phase 11]
│       │   │       │   ├── shopping-list.mdx   [Phase 11]
│       │   │       │   ├── ai-generation.mdx   [Phase 11]
│       │   │       │   └── calendar-sync.mdx   [Phase 11]
│       │   │       └── api/
│       │   │           ├── overview.mdx        [Phase 11]
│       │   │           ├── authentication.mdx  [Phase 11]
│       │   │           ├── recipes.mdx         [Phase 11]
│       │   │           ├── meal-plans.mdx      [Phase 11]
│       │   │           ├── shopping-list.mdx   [Phase 11]
│       │   │           ├── family-members.mdx  [Phase 11]
│       │   │           └── settings.mdx        [Phase 11]
│       │   ├── pages/
│       │   │   └── index.astro                 [Phase 11]
│       │   ├── components/
│       │   │   ├── landing/
│       │   │   │   ├── Hero.astro              [Phase 11]
│       │   │   │   ├── Features.astro          [Phase 11]
│       │   │   │   ├── HowItWorks.astro        [Phase 11]
│       │   │   │   ├── SelfHostingCTA.astro    [Phase 11]
│       │   │   │   ├── MobileSection.astro     [Phase 11]
│       │   │   │   └── SiteFooter.astro        [Phase 11]
│       │   │   └── shared/
│       │   │       └── CodeBlock.astro         [Phase 11]
│       │   └── styles/
│       │       └── custom.css                  [Phase 11]
│       ├── CLAUDE.md                           [Phase 0]
│       ├── astro.config.mjs                    [Phase 11]
│       ├── tailwind.config.mjs                 [Phase 11]
│       └── package.json                        [Phase 0]
├── packages/
│   └── shared/
│       ├── src/
│       │   ├── constants.ts                    [Phase 1]
│       │   ├── schemas.ts                      [Phase 1]
│       │   └── types.ts                        [Phase 1]
│       ├── CLAUDE.md                           [Phase 0]
│       └── package.json                        [Phase 0]
├── docker/
│   ├── Dockerfile                              [Phase 7]
│   └── docker-compose.yml                      [Phase 7]
├── CLAUDE.md                                   [Phase 0]
├── turbo.json                                  [Phase 0]
├── pnpm-workspace.yaml                         [Phase 0]
├── .env.example                                [Phase 0]
├── .gitignore                                  [Phase 0]
└── package.json                                [Phase 0]
```

## 1.3 Tech stack (locked — do not deviate)

### `apps/server`

| Layer                        | Package                   | Version  |
| ---------------------------- | ------------------------- | -------- |
| Framework                    | `next`                    | 16.x (React 19) |
| UI components                | `shadcn/ui`               | latest   |
| Styling                      | `tailwindcss`             | 4.x      |
| ORM                          | `drizzle-orm`             | latest   |
| SQLite driver                | `better-sqlite3`          | latest   |
| JWT                          | `jose`                    | latest   |
| Password hashing             | `bcryptjs`                | latest   |
| Input validation             | `zod`                     | 4.x      |
| Google OAuth                 | `next-auth`               | 4.x (v5 is still beta-only; re-evaluate once stable) |
| Encryption (API key at rest) | `node:crypto` AES-256-GCM | built-in |

Upgraded from Next 14/React 18/Tailwind 3/Zod 3 in a later pass — see §1.4 for the
`packageExtensions` note this required, and §5.9 for the session-longevity work that came with
it. `eslint` is intentionally held at 9.x rather than the newest 10.x: `eslint-config-next`
16.x's own plugin dependencies (`eslint-plugin-import`, `eslint-plugin-jsx-a11y`,
`eslint-plugin-react`) don't yet declare support for ESLint 10.

### `apps/mobile`

| Layer          | Package                        | Version |
| -------------- | ------------------------------ | ------- |
| Framework      | `expo`                         | SDK 51  |
| Router         | `expo-router`                  | v3      |
| UI             | `@gluestack-ui/themed`         | latest  |
| Styling        | `nativewind`                   | v4      |
| Calendar grid  | `react-native-calendars`       | latest  |
| Animations     | `react-native-reanimated`      | v3      |
| Gestures       | `react-native-gesture-handler` | latest  |
| Local cache    | `expo-sqlite`                  | latest  |
| Secure storage | `expo-secure-store`            | latest  |
| Icons          | `@expo/vector-icons`           | latest  |

### `apps/site`

| Layer      | Package                       | Version |
| ---------- | ----------------------------- | ------- |
| Framework  | `astro`                       | 7.x     |
| Docs theme | `@astrojs/starlight`          | latest  |
| Styling    | `tailwindcss` via `@tailwindcss/vite` | 4.x (Tailwind's own Vite plugin — `@astrojs/tailwind` never gained Tailwind v4 or Astro 7 support) |
| Search     | Starlight built-in (Pagefind) | —       |

### `packages/shared`

| Layer      | Package          |
| ---------- | ---------------- |
| Validation | `zod`            |
| TypeScript | `typescript` 5.x |

## 1.4 Environment variables

**`apps/server/.env` (do not commit):**

```
DATABASE_PATH=./data/familyplate.db
JWT_SECRET=                        # min 32 random chars — REQUIRED
JWT_ACCESS_EXPIRY=1h               # short-lived; middleware silently refreshes it — see §5.9
JWT_REFRESH_EXPIRY=7d              # un-checked "Remember me" duration
JWT_REMEMBER_EXPIRY=90d            # checked "Remember me" duration (also used for mobile logins)
NEXTAUTH_SECRET=                   # min 32 random chars — REQUIRED
NEXTAUTH_URL=http://localhost:3000 # Full URL server is accessible at
ENCRYPTION_KEY=                    # 32 random bytes, hex-encoded — encrypts Gemini/Pexels keys at rest
GOOGLE_CLIENT_ID=                  # optional — powers BOTH "Sign in with Google" and Calendar linking
GOOGLE_CLIENT_SECRET=              # optional — see above
OTEL_ENABLED=                      # optional — "1" to export metrics/traces via OpenTelemetry
OTEL_EXPORTER_OTLP_ENDPOINT=       # optional — required if OTEL_ENABLED=1
OTEL_EXPORTER_OTLP_HEADERS=        # optional — comma-separated key=value headers
OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE= # optional — "delta" for Datadog
OTEL_RESOURCE_ATTRIBUTES=          # optional — e.g. deployment.environment.name=homelab
OTEL_SERVICE_NAME=home-cms         # optional
PORT=3000
```

Recipe cover photos (Pexels search + manual upload) don't need an env var — the Pexels API key is
configured at runtime from Settings and stored encrypted in the `settings` table, the same pattern
used for the Gemini key.

**`docker/.env` (shipped with repo as `.env.example`):**

```
JWT_SECRET=
JWT_ACCESS_EXPIRY=1h
JWT_REFRESH_EXPIRY=7d
JWT_REMEMBER_EXPIRY=90d
NEXTAUTH_SECRET=
NEXTAUTH_URL=http://localhost:3000
ENCRYPTION_KEY=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
OTEL_ENABLED=
OTEL_EXPORTER_OTLP_ENDPOINT=
OTEL_EXPORTER_OTLP_HEADERS=
OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=
OTEL_RESOURCE_ATTRIBUTES=
OTEL_SERVICE_NAME=
```

See [Observability](/self-hosting/observability/) for OpenTelemetry setup recipes (Datadog Agent,
a local Collector, Prometheus).

---

## Part 2 — Data Schema

## 2.1 Complete Drizzle schema (`apps/server/src/lib/db/schema.ts`)

All tables defined in full. Drizzle types are inferred and exported. Every FK uses `references()` with `onDelete` behavior specified.

### `users`

```typescript
export const users = sqliteTable("users", {
  id: text("id").primaryKey(), // uuid
  name: text("name").notNull(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("admin"), // 'admin' | 'member'
  email: text("email").unique(), // nullable — used for "Sign in with Google" matching and Gravatar lookup
  avatarUrl: text("avatar_url"), // nullable — custom upload; falls back to Gravatar(email), then initials
  googleRefreshToken: text("google_refresh_token"), // null unless Calendar linked
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

### `refresh_tokens`

```typescript
export const refreshTokens = sqliteTable("refresh_tokens", {
  token: text("token").primaryKey(), // 32 bytes, hex
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(), // ISO datetime
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

### `recipes`

```typescript
export const recipes = sqliteTable("recipes", {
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
});
```

### `ingredient_catalog`

```typescript
export const ingredientCatalog = sqliteTable("ingredient_catalog", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  nameNormalized: text("name_normalized").notNull().unique(), // lowercase trimmed
  category: text("category").notNull(), // IngredientCategory
  isBuiltin: integer("is_builtin").default(0), // 0|1
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

### `recipe_components`

```typescript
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
```

### `ingredients`

```typescript
export const ingredients = sqliteTable("ingredients", {
  id: text("id").primaryKey(),
  recipeId: text("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  catalogId: text("catalog_id")
    .notNull()
    .references(() => ingredientCatalog.id),
  componentId: text("component_id").references(() => recipeComponents.id, {
    onDelete: "set null",
  }),
  quantity: text("quantity"), // e.g. "2 cups"
  optional: integer("optional").default(0),
});
```

### `meal_ratings`

```typescript
export const mealRatings = sqliteTable("meal_ratings", {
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
});
```

### `meal_plans`

```typescript
export const mealPlans = sqliteTable("meal_plans", {
  id: text("id").primaryKey(),
  weekStart: text("week_start").notNull(), // ISO date, Monday
  createdBy: text("created_by").references(() => users.id, {
    onDelete: "set null",
  }),
  notes: text("notes"),
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

### `meal_plan_entries`

```typescript
export const mealPlanEntries = sqliteTable("meal_plan_entries", {
  id: text("id").primaryKey(),
  planId: text("plan_id")
    .notNull()
    .references(() => mealPlans.id, { onDelete: "cascade" }),
  recipeId: text("recipe_id")
    .notNull()
    .references(() => recipes.id),
  dayOfWeek: integer("day_of_week").notNull(), // 0=Mon, 6=Sun
  mealSlot: text("meal_slot").notNull(), // MealSlot
  complexityOverride: integer("complexity_override"),
  gcalEventId: text("gcal_event_id"),
});
```

### `family_members`

```typescript
export const familyMembers = sqliteTable("family_members", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  isKid: integer("is_kid").default(0),
  avatarColor: text("avatar_color").default("#6366f1"), // indigo default
  icon: text("icon"), // nullable emoji/short label
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }), // nullable — set when this member has a login
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

Every login-capable `users` row gets a matching `family_members` row with `userId` pointing back at
it — the setup wizard creates one for the initial admin, and an idempotent startup backfill
(`lib/db/backfill.ts`) creates one for any user that predates this link. This is what lets
`recipes.createdByMemberId` and `meal_ratings.ratedByMemberId` always have someone to point at, and
is the foundation for eventually letting kids log in with their own credentials or attributing
chores to a specific member — `family_members` is the first-class household-roster concept;
`users` is purely the auth/login concept. Not every `family_members` row has a `userId` (most kids
won't), but every `users` row has exactly one `family_members` row.

### `member_avoidances`

```typescript
export const memberAvoidances = sqliteTable("member_avoidances", {
  id: text("id").primaryKey(),
  memberId: text("member_id")
    .notNull()
    .references(() => familyMembers.id, { onDelete: "cascade" }),
  avoidanceValue: text("avoidance_value").notNull(), // substring matched against catalog.name_normalized
  reason: text("reason"),
  severity: text("severity").notNull().default("avoid"), // 'dislike' | 'avoid'
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

### `kids_picks`

```typescript
export const kidsPicks = sqliteTable("kids_picks", {
  id: text("id").primaryKey(),
  recipeId: text("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  memberId: text("member_id")
    .notNull()
    .references(() => familyMembers.id, { onDelete: "cascade" }),
  weekStart: text("week_start").notNull(), // ISO date
  createdAt: text("created_at").default(sql`(datetime('now'))`),
});
```

### `settings`

```typescript
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value"),
});
```

## 2.2 Exported types

At the bottom of `schema.ts`, export inferred types for use in `packages/shared`:

```typescript
export type User = typeof users.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
export type NewRecipe = typeof recipes.$inferInsert;
export type IngredientCatalogItem = typeof ingredientCatalog.$inferSelect;
export type Ingredient = typeof ingredients.$inferSelect;
export type RecipeComponent = typeof recipeComponents.$inferSelect;
export type MealRating = typeof mealRatings.$inferSelect;
export type MealPlan = typeof mealPlans.$inferSelect;
export type MealPlanEntry = typeof mealPlanEntries.$inferSelect;
export type FamilyMember = typeof familyMembers.$inferSelect;
export type MemberAvoidance = typeof memberAvoidances.$inferSelect;
export type KidsPick = typeof kidsPicks.$inferSelect;
```

## 2.3 Setting keys (define as const in schema.ts)

```typescript
export const SETTING_KEYS = {
  HOUSEHOLD_NAME: "household_name",
  KIDS_MODE_PIN_HASH: "kids_mode_pin_hash",
  COMPLEXITY_WEEKDAY_MAX: "complexity_weekday_max",
  COMPLEXITY_WEEKEND_MAX: "complexity_weekend_max",
  NUTRITION_GOALS: "nutrition_goals",
  GCAL_ENABLED: "gcal_enabled",
  GCAL_CALENDAR_ID: "gcal_calendar_id",
  GCAL_MEAL_TIME: "gcal_meal_time",
  GCAL_PREP_REMINDER_MINS: "gcal_prep_reminder_minutes",
  GEMINI_API_KEY_ENC: "gemini_api_key_encrypted",
  GEMINI_API_KEY_IV: "gemini_api_key_iv",
  PEXELS_API_KEY_ENC: "pexels_api_key_encrypted",
  PEXELS_API_KEY_IV: "pexels_api_key_iv",
  SETUP_COMPLETE: "setup_complete",
} as const;
```

The Gemini and Pexels keys share one AES-256-GCM encrypt/decrypt implementation
(`lib/crypto.ts` — `encryptSecret`/`decryptSecret`), so a future third API key only needs its own
pair of `SETTING_KEYS` entries and a thin `store*Key`/`retrieve*Key` wrapper, not a new cipher.

## 2.4 Default settings (insert on seed)

```typescript
const DEFAULT_SETTINGS: Array<{ key: string; value: string }> = [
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
  { key: SETTING_KEYS.SETUP_COMPLETE, value: "0" },
];
```

---

## Part 3 — Shared Package

## 3.1 `packages/shared/src/constants.ts`

```typescript
export const CUISINES = [
  "american",
  "chinese",
  "japanese",
  "korean",
  "thai",
  "indian",
  "mexican",
  "italian",
  "mediterranean",
  "french",
  "greek",
  "middle-eastern",
  "latin-american",
  "bbq",
  "asian",
  "other",
] as const;
export type Cuisine = (typeof CUISINES)[number];

export const INGREDIENT_CATEGORIES = [
  "staple",
  "spice",
  "pantry",
  "fresh",
  "protein",
  "grain",
  "dairy",
  "other",
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

// 'fresh' | 'protein' | 'grain' | 'dairy' | 'other' → need to buy
// 'staple' | 'spice' | 'pantry' → check pantry
export const NEED_TO_BUY_CATEGORIES: IngredientCategory[] = [
  "fresh",
  "protein",
  "grain",
  "dairy",
  "other",
];
export const CHECK_PANTRY_CATEGORIES: IngredientCategory[] = [
  "staple",
  "spice",
  "pantry",
];

export const FOOD_GROUPS = [
  "protein",
  "vegetable",
  "grain",
  "dairy",
  "fruit",
  "fat",
] as const;
export type FoodGroup = (typeof FOOD_GROUPS)[number];

export const COMPONENT_ROLES = [
  "protein-main",
  "grain-base",
  "vegetable",
  "sauce-glaze",
  "topping",
  "side",
  "other",
] as const;
export type ComponentRole = (typeof COMPONENT_ROLES)[number];

export const MEAL_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const AVOIDANCE_SEVERITIES = ["dislike", "avoid"] as const;
export type AvoidanceSeverity = (typeof AVOIDANCE_SEVERITIES)[number];

export const COMPLEXITY_LABELS: Record<number, string> = {
  1: "Open & heat",
  2: "Simple one-pan",
  3: "Moderate",
  4: "Multi-step",
  5: "Advanced",
};

export const COMPLEXITY_COLORS: Record<string, { bg: string; text: string }> = {
  low: { bg: "bg-green-100", text: "text-green-800" }, // 1–2
  medium: { bg: "bg-amber-100", text: "text-amber-800" }, // 3
  high: { bg: "bg-red-100", text: "text-red-800" }, // 4–5
};

export function complexityLevel(n: number): "low" | "medium" | "high" {
  if (n <= 2) return "low";
  if (n === 3) return "medium";
  return "high";
}
```

## 3.2 `packages/shared/src/schemas.ts`

Define Zod schemas for every API request and response. These are used server-side for validation and mobile-side for parsing responses. Export every schema with a descriptive name.

Key schemas required (Claude Code must implement all of these):

```typescript
// Auth
export const LoginRequestSchema = z.object({
  username: z.string(),
  password: z.string(),
});
export const AuthTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});
export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string(),
  role: z.string(),
  email: z.string().email().nullable(),
  avatarUrl: z.string().nullable(),
});
export const UpdateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().nullable().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

// Recipes
export const RecipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  instructions: z.string().nullable(),
  servings: z.number(),
  prepMinutes: z.number().nullable(),
  cookMinutes: z.number().nullable(),
  complexity: z.number().min(1).max(5).nullable(),
  kidFriendly: z.number(),
  cuisine: z.string().nullable(),
  foodGroups: z.array(z.string()),
  tags: z.array(z.string()),
  source: z.string(),
  imageUrl: z.string().nullable(),
  createdByMemberId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  // Computed fields included in GET responses:
  avgRating: z.number().nullable().optional(),
  avoidanceFlags: z.array(AvoidanceFlagSchema).optional(),
});
export const CreateRecipeSchema = RecipeSchema.omit({
  id: true,
  createdByMemberId: true, // derived server-side from the authenticated user
  createdAt: true,
  updatedAt: true,
  avgRating: true,
  avoidanceFlags: true,
}).extend({
  imageUrl: z.string().nullable().optional(),
});
export const UpdateRecipeSchema = CreateRecipeSchema.partial();

// Recipe images
export const PexelsKeyRequestSchema = z.object({
  apiKey: z.string().min(1),
});
export const PexelsPhotoSchema = z.object({
  id: z.number(),
  url: z.string(),
  thumbnail: z.string(),
  photographer: z.string(),
});

// Avoidance flags (computed, not stored)
export const AvoidanceFlagSchema = z.object({
  memberId: z.string(),
  memberName: z.string(),
  avoidanceValue: z.string(),
  severity: z.enum(["dislike", "avoid"]),
});

// Ingredients
export const IngredientSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  catalogId: z.string(),
  componentId: z.string().nullable(),
  quantity: z.string().nullable(),
  optional: z.number(),
  // Joined from catalog:
  name: z.string(),
  nameNormalized: z.string(),
  category: z.string(),
});

// Catalog
export const CatalogItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameNormalized: z.string(),
  category: z.string(),
  isBuiltin: z.number(),
});
export const CreateCatalogItemSchema = z.object({
  name: z.string().min(1),
  category: z.enum(INGREDIENT_CATEGORIES),
});

// Meal plans
export const MealPlanSchema = z.object({
  id: z.string(),
  weekStart: z.string(),
  notes: z.string().nullable(),
  createdAt: z.string(),
});
export const MealPlanEntrySchema = z.object({
  id: z.string(),
  planId: z.string(),
  recipeId: z.string(),
  dayOfWeek: z.number().min(0).max(6),
  mealSlot: z.enum(MEAL_SLOTS),
  complexityOverride: z.number().nullable(),
  gcalEventId: z.string().nullable(),
  // Joined:
  recipe: RecipeSchema.optional(),
});
export const CreateEntrySchema = z.object({
  recipeId: z.string(),
  dayOfWeek: z.number().min(0).max(6),
  mealSlot: z.enum(MEAL_SLOTS),
});

// Shopping list
export const ShoppingItemSchema = z.object({
  name: z.string(),
  quantity: z.string(),
  category: z.string(),
  ambiguous: z.boolean(), // true if quantities couldn't be summed
  sourceRecipes: z.array(z.string()),
});
export const ShoppingListSchema = z.object({
  weekStart: z.string(),
  needToBuy: z.array(ShoppingItemSchema),
  checkPantry: z.array(ShoppingItemSchema),
});

// Family members
export const FamilyMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  isKid: z.number(),
  avatarColor: z.string(),
  icon: z.string().nullable(),
  userId: z.string().nullable(),
  createdAt: z.string(),
  avoidances: z.array(AvoidanceSchema).optional(),
});
export const CreateFamilyMemberSchema = z.object({
  name: z.string().min(1),
  isKid: z.number(),
  avatarColor: z.string().optional(),
  icon: z.string().optional(),
});
export const UpdateFamilyMemberSchema = CreateFamilyMemberSchema.partial();
export const AvoidanceSchema = z.object({
  id: z.string(),
  memberId: z.string(),
  avoidanceValue: z.string(),
  reason: z.string().nullable(),
  severity: z.enum(["dislike", "avoid"]),
});
export const CreateAvoidanceSchema = z.object({
  avoidanceValue: z.string().min(1),
  severity: z.enum(["dislike", "avoid"]),
  reason: z.string().optional(),
});

// AI generation
export const GenerateRecipeRequestSchema = z.object({
  prompt: z.string().min(1),
  constraints: z.array(z.string()).default([]),
  cuisine: z.string().default("any"),
  excludeRecipeNames: z.array(z.string()).default([]),
});

// API response envelope
export const ApiResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    data: dataSchema.nullable(),
    error: z.object({ code: z.string(), message: z.string() }).nullable(),
  });

// Pagination
export const PaginatedSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  });
```

---

## Part 4 — API Specification

## 4.1 Conventions

**Base path:** All routes under `/api/`  
**Auth:** All routes require `Authorization: Bearer {accessToken}` except `/api/auth/*`, `/api/health`,
`/api/google-auth/*` (NextAuth-managed OAuth redirects, which run before the app's own JWT exists),
and `/api/uploads/*` (publicly readable recipe photos — no more sensitive than a Pexels URL, and
mobile's native `<Image>` can't attach the app's auth cookie/header to a plain image request anyway).  
**Response envelope:**

```json
{ "data": <payload or null>, "error": { "code": "ERROR_CODE", "message": "Human message" } | null }
```

**Error codes (define in `lib/api/errors.ts`):**

```typescript
export const ErrorCodes = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  CONFLICT: "CONFLICT",
  INTERNAL: "INTERNAL",
  AI_NOT_CONFIGURED: "AI_NOT_CONFIGURED",
  AI_PARSE_FAILED: "AI_PARSE_FAILED",
  IMAGES_NOT_CONFIGURED: "IMAGES_NOT_CONFIGURED",
  CALENDAR_ERROR: "CALENDAR_ERROR",
  SETUP_REQUIRED: "SETUP_REQUIRED",
} as const;
```

**Response helpers (`lib/api/response.ts`):**

```typescript
export function ok<T>(data: T, status = 200): NextResponse;
export function err(
  code: string,
  message: string,
  status: number,
): NextResponse;
export function paginated<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): NextResponse;
```

**Middleware (`lib/auth/middleware.ts`):**

```typescript
export async function requireAuth(
  request: NextRequest,
): Promise<{ user: User } | NextResponse>;
// Returns user on success; returns 401 NextResponse on failure.
// Checks Authorization header for Bearer token, verifies JWT, returns user row.
```

## 4.2 Full endpoint table

| Method | Path                                              | Auth | Body schema                                                                                   | Success response                                             |
| ------ | ------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| GET    | `/api/health`                                     | None | —                                                                                             | `{ status:'ok', version: string }`                           |
| POST   | `/api/auth/login`                                 | None | `LoginRequestSchema` (`username` accepts either username or email)                            | `AuthTokensSchema`                                           |
| POST   | `/api/auth/refresh`                               | None | `{ refreshToken: string }`                                                                    | `AuthTokensSchema`                                           |
| POST   | `/api/auth/forgot-password`                       | None | `ForgotPasswordRequestSchema` (`{ identifier }`)                                              | `{}` (always, regardless of match)                            |
| POST   | `/api/auth/reset-password`                        | None | `ResetPasswordRequestSchema` (`{ token, newPassword }`)                                       | `{}`                                                          |
| POST   | `/api/auth/logout`                                | None | `{ refreshToken: string }`                                                                    | `{}`                                                         |
| GET    | `/api/auth/me`                                    | JWT  | —                                                                                             | `UserSchema`                                                 |
| PATCH  | `/api/auth/me`                                    | JWT  | `UpdateProfileSchema`                                                                         | `UserSchema`                                                 |
| POST   | `/api/profile/avatar`                             | JWT  | `multipart/form-data` (`image` file, JPEG/PNG/WebP, max 5MB)                                  | `{ avatarUrl: string }`                                       |
| DELETE | `/api/profile/avatar`                             | JWT  | —                                                                                             | `{}`                                                          |
| GET    | `/api/uploads/avatars/:filename`                  | None | —                                                                                             | Image bytes (public, like a Gravatar URL)                    |
| GET/POST | `/api/google-auth/signin/google-login`, `/api/google-auth/signin/google-calendar` | None | NextAuth-managed OAuth redirect flows                          | Redirect                                                      |
| GET    | `/api/recipes`                                    | JWT  | query: search, cuisine, complexity_min, complexity_max, kid_friendly, food_group, page, limit | `PaginatedSchema(RecipeSchema)`                              |
| POST   | `/api/recipes`                                    | JWT  | `CreateRecipeSchema` + ingredients + components                                               | `RecipeSchema`                                               |
| GET    | `/api/recipes/:id`                                | JWT  | —                                                                                             | `RecipeSchema` + full ingredients + components               |
| PATCH  | `/api/recipes/:id`                                | JWT  | `UpdateRecipeSchema`                                                                          | `RecipeSchema`                                               |
| DELETE | `/api/recipes/:id`                                | JWT  | —                                                                                             | `{}`                                                         |
| GET    | `/api/recipes/:id/ratings`                        | JWT  | —                                                                                             | `MealRating[]`                                               |
| POST   | `/api/recipes/:id/ratings`                        | JWT  | `{ rating, ratedBy, ratedByMemberId?, notes?, cookedOn }`                                     | `MealRating`                                                 |
| POST   | `/api/recipes/:id/image`                          | JWT  | `multipart/form-data` (`image` file, JPEG/PNG/WebP, max 5MB)                                  | `{ imageUrl: string }`                                       |
| GET    | `/api/uploads/recipes/:filename`                  | None | —                                                                                             | Image bytes (public, like a Pexels URL — not sensitive data) |
| GET    | `/api/catalog`                                    | JWT  | query: search (min 1 char), category, limit (default 20)                                      | `CatalogItemSchema[]`                                        |
| POST   | `/api/catalog`                                    | JWT  | `CreateCatalogItemSchema`                                                                     | `CatalogItemSchema`                                          |
| GET    | `/api/meal-plans`                                 | JWT  | query: week_start (ISO date, required)                                                        | `MealPlanSchema` + entries                                   |
| PATCH  | `/api/meal-plans/:id`                             | JWT  | `{ notes? }`                                                                                  | `MealPlanSchema`                                             |
| POST   | `/api/meal-plans/:id/entries`                     | JWT  | `CreateEntrySchema`                                                                           | `MealPlanEntrySchema`                                        |
| PATCH  | `/api/meal-plans/:id/entries/:entryId`            | JWT  | Partial `CreateEntrySchema`                                                                   | `MealPlanEntrySchema`                                        |
| DELETE | `/api/meal-plans/:id/entries/:entryId`            | JWT  | —                                                                                             | `{}`                                                         |
| POST   | `/api/meal-plans/:id/autofill`                    | JWT  | `{ overwriteExisting: boolean }`                                                              | `MealPlanEntrySchema[]`                                      |
| GET    | `/api/meal-plans/:id/export`                      | JWT  | —                                                                                             | `.ics` file bytes (`Content-Type: text/calendar`)            |
| GET    | `/api/shopping-list`                              | JWT  | query: week_start (required)                                                                  | `ShoppingListSchema`                                         |
| GET    | `/api/family-members`                             | JWT  | —                                                                                             | `FamilyMemberSchema[]` (with avoidances)                     |
| POST   | `/api/family-members`                             | JWT  | `CreateFamilyMemberSchema` (`{ name, isKid, avatarColor?, icon? }`)                            | `FamilyMemberSchema`                                         |
| PATCH  | `/api/family-members/:id`                         | JWT  | `UpdateFamilyMemberSchema` (partial create body)                                               | `FamilyMemberSchema`                                         |
| DELETE | `/api/family-members/:id`                         | JWT  | —                                                                                             | `{}`                                                         |
| GET    | `/api/family-members/:id/avoidances`              | JWT  | —                                                                                             | `AvoidanceSchema[]`                                          |
| POST   | `/api/family-members/:id/avoidances`              | JWT  | `CreateAvoidanceSchema`                                                                       | `AvoidanceSchema`                                            |
| DELETE | `/api/family-members/:id/avoidances/:avoidanceId` | JWT  | —                                                                                             | `{}`                                                         |
| GET    | `/api/kids-picks`                                 | JWT  | query: week_start (required)                                                                  | `{ recipeId, memberId, memberName, recipe: RecipeSchema }[]` |
| POST   | `/api/kids-picks`                                 | JWT  | `{ recipeId, memberId, weekStart }`                                                           | `KidsPick`                                                   |
| DELETE | `/api/kids-picks/:id`                             | JWT  | —                                                                                             | `{}`                                                         |
| POST   | `/api/ai/generate`                                | JWT  | `GenerateRecipeRequestSchema`                                                                 | `{ recipe: CreateRecipeSchema, raw: string }`                |
| POST   | `/api/calendar/sync`                              | JWT  | `{ weekStart: string }`                                                                       | `{ synced: number, failed: number }`                         |
| GET    | `/api/calendar/list`                              | JWT  | —                                                                                             | `{ id: string, summary: string, primary: boolean }[]`        |
| GET    | `/api/settings`                                   | JWT  | —                                                                                             | `Record<string, string>` (non-sensitive keys only)           |
| PATCH  | `/api/settings`                                   | JWT  | `Record<string, string>`                                                                      | `Record<string, string>`                                     |
| POST   | `/api/settings/gemini-key`                        | JWT  | `{ apiKey: string }`                                                                          | `{ valid: boolean }`                                         |
| DELETE | `/api/settings/gemini-key`                        | JWT  | —                                                                                             | `{}`                                                         |
| POST   | `/api/settings/pexels-key`                        | JWT  | `PexelsKeyRequestSchema`                                                                      | `{ valid: boolean }`                                         |
| DELETE | `/api/settings/pexels-key`                        | JWT  | —                                                                                             | `{}`                                                         |
| GET    | `/api/images/search`                              | JWT  | query: query (required)                                                                       | `PexelsPhotoSchema[]`                                        |
| GET    | `/api/users`                                      | Admin | —                                                                                             | `User[]` (each with a linked `familyMember` or `null`)       |
| POST   | `/api/users`                                      | Admin | `CreateUserSchema` (`{ name, username, password, role, email?, familyMemberId? }`)             | `User`                                                        |
| PATCH  | `/api/users/:id`                                  | Admin | `AdminUpdateUserSchema` (`{ name?, email?, role?, password? }`)                                | `User`                                                        |
| DELETE | `/api/users/:id`                                  | Admin | —                                                                                             | `{}` (409 if this is the last remaining admin)                |
| POST   | `/api/settings/factory-reset`                     | Admin | `{ mode: 'data-only' \| 'full', confirm: 'RESET' }`                                            | `{ mode }`                                                    |
| GET    | `/api/settings/google-oauth`                      | Admin | —                                                                                             | `{ source: 'database' \| 'env' \| 'none' }`                    |
| POST   | `/api/settings/google-oauth`                      | Admin | `{ clientId, clientSecret }`                                                                   | `{ source: 'database' }`                                      |
| DELETE | `/api/settings/google-oauth`                      | Admin | —                                                                                             | `{ source: 'env' \| 'none' }` (reverts to `.env`)              |
| GET    | `/api/settings/smtp`                              | Admin | —                                                                                             | `{ configured: boolean }`                                    |
| POST   | `/api/settings/smtp`                              | Admin | `SmtpSettingsRequestSchema` (`{ host, port, user, password, from, secure }`)                   | `{ configured: true }`                                       |
| DELETE | `/api/settings/smtp`                              | Admin | —                                                                                             | `{ configured: false }`                                      |
| POST   | `/api/settings/smtp/test`                         | Admin | —                                                                                             | `{ sent: true }` (emails the signed-in admin's own address)   |

## 4.3 `GET /api/meal-plans?week_start=` behavior

This endpoint is idempotent-create: if no `meal_plans` row exists for the given `week_start`, one is created and returned. The response includes the plan with all its entries (and each entry's joined recipe). This means the client never needs to call `POST /api/meal-plans` explicitly.

---

## Part 5 — Business Logic

## 5.1 Shopping list aggregation (`lib/shopping/aggregate.ts`)

```typescript
export async function aggregateShoppingList(
  weekStart: string,
): Promise<ShoppingList>;
```

**Algorithm (implement exactly as described):**

1. Query all `meal_plan_entries` for the week's plan where `meal_slot = 'dinner'`
2. For each entry, join `ingredients → ingredient_catalog` to get `name`, `nameNormalized`, `category`, `quantity`
3. Build a `Map<string, AggregatedItem>` keyed on `nameNormalized`
4. For each ingredient:
   - If key not in map: add `{ name, nameNormalized, category, quantities: [quantity], sourceRecipes: [recipeName], ambiguous: false }`
   - If key exists: push quantity to `quantities`, add recipe name to `sourceRecipes`
5. After all ingredients processed, attempt quantity summation per item:
   - Parse each quantity string with regex: `/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)/`
   - If all quantities share the same unit AND unit is non-empty: sum the numbers, set `quantity = "{sum} {unit}"`, `ambiguous = false`
   - Otherwise: set `quantity = quantities.join(' + ')`, `ambiguous = true`
6. Split into `needToBuy` (categories in `NEED_TO_BUY_CATEGORIES`) and `checkPantry` (categories in `CHECK_PANTRY_CATEGORIES`)
7. Sort `needToBuy` by category then name alphabetically

**Critical rule:** Never discard an ingredient. If in doubt about summation, mark ambiguous.

## 5.2 Preference filtering (`lib/recipes/filter-by-preferences.ts`)

```typescript
export interface AvoidanceFlag {
  memberId: string;
  memberName: string;
  avoidanceValue: string;
  severity: "dislike" | "avoid";
}

export async function getAvoidanceFlags(
  recipeId: string,
): Promise<AvoidanceFlag[]>;
```

**Algorithm:**

1. Query all `ingredients` for `recipeId`, join `ingredient_catalog` to get `nameNormalized`
2. Query all `member_avoidances` joined with `family_members`
3. For each avoidance: check if any ingredient's `nameNormalized` contains `avoidance.avoidanceValue` (case-insensitive substring: `nameNormalized.includes(avoidanceValue.toLowerCase())`)
4. If match: add `AvoidanceFlag` to result
5. Deduplicate by `memberId + avoidanceValue`

```typescript
export async function hasHardAvoidance(
  recipeId: string,
  kidOnly = false,
): Promise<boolean>;
// Returns true if any 'avoid'-severity flag exists.
// If kidOnly=true, only check family_members where is_kid=1.
```

## 5.3 Auto-fill algorithm (`lib/planner/autofill.ts`)

```typescript
export async function autofillPlan(
  planId: string,
  overwriteExisting: boolean,
): Promise<MealPlanEntry[]>;
```

**Algorithm:**

1. Load the plan and all current entries
2. Determine target days: all 7 days where `mealSlot = 'dinner'`. If `overwriteExisting = false`, skip days that already have a dinner entry.
3. Get `complexity_weekday_max` and `complexity_weekend_max` from settings
4. Get last-cooked dates: query `meal_ratings` for all recipes, find most recent `cooked_on`. Build `Set<string>` of recipe IDs cooked within 14 days.
5. Get current week's nutrition coverage: count `foodGroups` JSON arrays across existing dinner entries. Identify underrepresented food groups vs `nutrition_goals` setting.
6. Get all `avoid`-severity flagged recipe IDs (flat list) from all family members
7. Get kid-friendly setting — if `kids_mode_enabled = '1'`, add `kid_friendly = 1` constraint
8. For each target day (Monday → Sunday):
   a. Determine `maxComplexity`: day_of_week 0–4 = weekday max; 5–6 = weekend max
   b. Query candidate recipes: `complexity <= maxComplexity AND id NOT IN (recently_cooked) AND id NOT IN (hard_avoided)`
   c. Score each candidate:
   - Base score: `avgRating * 20` (0–100)
   - Bonus +15: recipe contains an underrepresented food group
   - Bonus +10: kid_friendly = 1
   - Penalty -30: recipe has any `dislike`-severity flag
     d. Sort candidates by score descending; select from top 5 randomly (weighted by score)
     e. If no candidates found: skip the slot (do not error)
     f. Insert `meal_plan_entry`, update nutrition coverage counts
9. Return all newly created entries

## 5.4 AI generation (`lib/ai/gemini.ts` + `lib/ai/prompt-builder.ts`)

### Gemini key storage

Keys are stored encrypted at rest using AES-256-GCM:

```typescript
// lib/ai/gemini.ts
export async function storeGeminiKey(apiKey: string): Promise<void>;
// Encrypts with ENCRYPTION_KEY env var (32-byte hex → Buffer)
// Stores ciphertext in SETTING_KEYS.GEMINI_API_KEY_ENC and IV in SETTING_KEYS.GEMINI_API_KEY_IV

export async function retrieveGeminiKey(): Promise<string | null>;
// Decrypts and returns key, or null if not set

export async function validateGeminiKey(apiKey: string): Promise<boolean>;
// Makes a minimal generate call with max_tokens=1 to verify key works
```

### Prompt builder (`lib/ai/prompt-builder.ts`)

```typescript
export async function buildRecipePrompt(params: {
  userPrompt: string;
  constraints: string[];
  cuisine: string;
  excludeRecipeNames: string[];
}): Promise<{ system: string; user: string }>;
```

Loads family members + their `avoid`-severity avoidances from DB. Formats as:
`"Kid 1: avoid shrimp, avoid chicken drumstick | Kid 2: avoid steak"`

**System instruction (exact text):**

```
You are a family recipe generator. Return ONLY a valid JSON object. No explanation, no markdown fences, no preamble, no trailing text. Your entire response must be parseable by JSON.parse() with no preprocessing.
```

**User message template (exact text, fill variables):**

```
Generate a recipe matching this request: {USER_PROMPT}

Constraints to apply: {CONSTRAINTS_CSV}
Cuisine: {CUISINE} (use "any" if not specified — choose freely)
Family avoidances — do not include any of these ingredients: {AVOIDANCES}
Do not suggest any meal with these names: {EXCLUDE_NAMES_CSV}

Return this exact JSON shape and nothing else:
{
  "name": "string",
  "description": "string (1-2 friendly sentences)",
  "servings": number,
  "prep_minutes": number,
  "cook_minutes": number,
  "complexity": number (1=open a can or heat, 2=simple one-pan, 3=moderate skill, 4=multiple components, 5=advanced technique),
  "kid_friendly": boolean,
  "cuisine": "string (one of: american|chinese|japanese|korean|thai|indian|mexican|italian|mediterranean|french|greek|middle-eastern|latin-american|bbq|asian|other)",
  "food_groups": ["string"] (subset of: protein|vegetable|grain|dairy|fruit|fat),
  "tags": ["string"],
  "ingredients": [
    {
      "name": "string",
      "quantity": "string",
      "category": "staple|spice|pantry|fresh|protein|grain|dairy|other",
      "optional": boolean
    }
  ],
  "instructions": "string (markdown, numbered steps, written for a home cook)"
}
```

### Generation endpoint behavior

`POST /api/ai/generate`:

1. Retrieve Gemini key — if null, return `AI_NOT_CONFIGURED` error
2. Build prompt
3. Call `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={KEY}` with POST body:

```json
{
  "systemInstruction": { "parts": [{ "text": "{SYSTEM}" }] },
  "contents": [{ "role": "user", "parts": [{ "text": "{USER}" }] }]
}
```

4. Extract text from `response.candidates[0].content.parts[0].text`
5. Attempt `JSON.parse()` — if fails, return `{ error: { code: 'AI_PARSE_FAILED', message: '...' }, data: { raw: <text> } }`
6. Validate parsed object against the recipe shape using Zod — if fails, return `AI_PARSE_FAILED` with the raw text
7. For each ingredient in AI response: attempt to find a matching `ingredient_catalog` entry by `nameNormalized` contains match. If not found, flag for user to confirm category.
8. Return `{ recipe: validatedShape, raw: responseText }`

## 5.5 Google Calendar sync (`lib/calendar/sync.ts`)

```typescript
export async function syncWeekToCalendar(
  weekStart: string,
  userId: string,
): Promise<{ synced: number; failed: number }>;
```

**Algorithm:**

1. Get user's `googleRefreshToken` — if null, throw `CALENDAR_ERROR: 'Google account not linked'`
2. Exchange refresh token for access token: `POST https://oauth2.googleapis.com/token`
3. Load settings: `gcal_calendar_id`, `gcal_meal_time`, `gcal_prep_reminder_minutes`
4. Query all dinner entries for the week with joined recipe data
5. For each entry:
   - Compute event date: `weekStart` + `dayOfWeek` days (Monday = 0)
   - Compute start time: date + `gcal_meal_time`
   - Compute end time: start + `(recipe.prepMinutes + recipe.cookMinutes)` minutes, minimum 30
   - Build event body:
     ```json
     {
       "summary": "{recipe.name}",
       "description": "Complexity: {complexity}/5 · Prep: {prep}min · Cook: {cook}min\n\nIngredients to buy:\n{needToBuyList}",
       "start": { "dateTime": "{ISO}", "timeZone": "UTC" },
       "end":   { "dateTime": "{ISO}", "timeZone": "UTC" },
       "reminders": { "useDefault": false, "overrides": [{ "method": "popup", "minutes": {reminderMins} }] }
     }
     ```
   - If `gcalEventId` is null: `POST .../events` → store returned `id` in `meal_plan_entries.gcal_event_id`
   - If `gcalEventId` exists: `PATCH .../events/{gcalEventId}`
   - On error: increment `failed` counter, log error, continue
6. Return `{ synced, failed }`

**Delete hook:** In `DELETE /api/meal-plans/:id/entries/:entryId`, before deleting the row, if `gcalEventId` is set, call `DELETE .../events/{gcalEventId}` (ignore errors).

### 5.5.1 iCal export (`lib/calendar/ical.ts`)

For households that don't want to link a Google account at all, `GET /api/meal-plans/:id/export`
generates a plain `.ics` file instead of pushing to the Calendar API — a static download rather than
a live sync (no `gcalEventId`-style linkage, no updates if a meal changes after export). It reuses
the exact same `computeEventTimes()` helper from `sync.ts` (same `gcal_meal_time` setting, same
prep+cook duration math, same 30-minute minimum) so the two calendar paths never disagree about when
a dinner event should actually be. `buildIcs()` hand-rolls a minimal RFC 5545 document: `VCALENDAR` /
`VEVENT` blocks, TEXT-value escaping (`\`, `;`, `,`, newlines), and 75-octet line folding — no
external dependency. The planner UI exposes this as an "Export .ics" button alongside "Publish to
calendar."

## 5.6 Dual Google OAuth (`lib/auth/next-auth.ts`)

Two Google OAuth flows share one Google Cloud OAuth client (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`)
but are registered as two distinct NextAuth providers with different `id`s, scopes, and `signIn`
callback behavior — they must never be merged into one flow:

- **`google-login`** — scope `openid email profile` only. On success, looks up a `users` row by
  `email`; if none matches, sign-in is rejected (`return false`, which NextAuth turns into a redirect
  to `/login?error=AccessDenied`). This is deliberate: it is a login alternative for an existing
  account, never a self-registration path. If it matches, the callback mints the app's own JWT
  access/refresh tokens and sets the same httpOnly cookies the username/password login flow uses
  (`lib/auth/jwt.ts`), then redirects to `callbackUrl`.
- **`google-calendar`** — scope `openid email profile https://www.googleapis.com/auth/calendar`,
  plus `access_type: offline, prompt: consent` to force a refresh token on every link. On success,
  the callback reads the app's own `accessToken` cookie (via `next/headers` `cookies()` — safe inside
  a NextAuth callback because it runs within the same request's `AsyncLocalStorage` context) to find
  which app user is currently signed in, then stores `account.refresh_token` onto that user's
  `users.googleRefreshToken`. If no app session cookie is present, linking fails.

Both flows are reachable at `/api/google-auth/signin/{id}?callbackUrl=...` — the "Sign in with
Google" link on `/login` uses `google-login`, and "Connect Google Calendar" on `/profile` uses
`google-calendar`. The `/login` page only renders the Google button when `GOOGLE_CLIENT_ID` is set.

## 5.7 Recipe images (`lib/images/pexels.ts`, `lib/images/uploads.ts`)

Two independent ways to set `recipes.imageUrl`:

**Pexels search** — same encrypted-key-at-rest pattern as the Gemini key (`lib/crypto.ts`):

```typescript
export async function storePexelsKey(apiKey: string): Promise<void>;
export async function retrievePexelsKey(): Promise<string | null>;
export async function validatePexelsKey(apiKey: string): Promise<boolean>;
export async function searchPexelsPhotos(query: string): Promise<PexelsPhoto[]>;
// GET https://api.pexels.com/v1/search?query={query}&per_page=12, header Authorization: {key}
// Maps photo.src.large → url, photo.src.medium → thumbnail
```

`GET /api/images/search?query=` throws `IMAGES_NOT_CONFIGURED` if no key is stored. Selecting a
result just `PATCH`es the recipe's `imageUrl` to the chosen Pexels URL directly — no download/proxy.
The search box (`recipes/[id]/image-picker.tsx`) defaults its query to the recipe's own `name` —
the most likely useful search term — but stays freely editable before submitting.

**Manual upload** — `POST /api/recipes/:id/image` accepts `multipart/form-data` (JPEG/PNG/WebP,
max 5MB), writes to `{dirname(DATABASE_PATH)}/uploads/recipes/{recipeId}-{timestamp}.{ext}` (next to
the SQLite file, so it persists inside the same Docker volume — see `familyplate_data` in
`docker-compose.yml`), and sets `recipes.imageUrl` to `/api/uploads/recipes/{filename}`.
`GET /api/uploads/recipes/:filename` serves the file back with a resolved-path check against the
uploads directory to reject path traversal, and is intentionally public (no JWT) — see §4.1.

### 5.7.1 Recipe structured data (`recipes/[id]/recipe-schema.ts`)

The recipe detail page emits a [schema.org `Recipe`](https://developers.google.com/search/docs/appearance/structured-data/recipe)
`<script type="application/ld+json">` block so recipes are eligible for Google rich results.
`buildRecipeJsonLd()` maps the app's data model onto the schema:

- `prepTime`/`cookTime`/`totalTime` — `recipes.prepMinutes`/`cookMinutes` converted to ISO-8601
  duration (`PT{n}M`); omitted when zero/null rather than emitting `PT0M`.
- `recipeIngredient` — flat string array from the recipe's ingredient rows.
- `recipeInstructions` — the stored markdown instructions blob is split into a `HowToStep[]` array
  (one step per line, stripping leading `1.`/`-`/`*` markers) rather than emitted as a single string,
  since Google's structured-data guidance prefers a step array. The same line-splitting logic
  (`parseSteps()`/`toHowToSteps()`) drives both the JSON-LD output and the numbered instructions list
  rendered on the page, so the two can never drift apart.
- `aggregateRating` — only included when at least one rating exists (`ratingCount > 0`); Google
  penalizes markup with a rating claim that can't be verified against visible page content.
- `author`, `datePublished`, `recipeYield`, `recipeCategory`, `recipeCuisine`, `keywords`, `image`,
  `url` — mapped directly from the recipe row / creating family member.

The page itself was redesigned around this data: a full-bleed hero image with the image picker
overlaid in the corner, a meta-info strip (prep/cook time, servings, average rating, complexity,
cuisine, "Added by {name}"), and a two-column body — a sticky ingredients/need-to-buy sidebar next to
a numbered instructions list — replacing the earlier flat labeled-sections layout.

## 5.8 OpenTelemetry (`lib/telemetry/otel.ts`)

Optional, off by default. `apps/server/src/instrumentation.ts` calls `startOtel()` first (before
`runStartup()`, so auto-instrumentation can patch `http`/`better-sqlite3`/etc. before the rest of the
app imports them). `startOtel()` only runs with `OTEL_ENABLED=1` and without
`OTEL_SDK_DISABLED=true`.
`buildResource()` describes the server: build defaults (service `home-cms`, version, commit), then the
container and process detectors, then `OTEL_RESOURCE_ATTRIBUTES` and `OTEL_SERVICE_NAME`, each winning over
the one before. `/api/health` isn't traced. Logs aren't exported: they go to the
container's output, as JSON lines with the trace id while telemetry is on (`json-logs.ts` replaces the `console` methods).

When enabled, it configures `@opentelemetry/sdk-node` with the OTLP HTTP trace and metric exporters
and `getNodeAutoInstrumentations()`. The exporters read `OTEL_EXPORTER_OTLP_ENDPOINT` and
`OTEL_EXPORTER_OTLP_HEADERS` from the environment themselves (standard OTel SDK behavior) — there is
no vendor-specific code path. This is why the same build works against Datadog Agent, a local
Collector, or any other OTLP receiver; only env vars change. See
[Observability](/self-hosting/observability/) for concrete recipes, and `next.config.mjs`'s
`serverExternalPackages` for why the OTel packages must be excluded from bundling (their optional
peer instrumentations aren't installed and would otherwise produce build warnings).

## 5.9 Session longevity & "Remember me" (`proxy.ts`, `lib/auth/jwt.ts`)

Two distinct changes, not just longer expiry numbers:

**Silent refresh.** `apps/server/src/proxy.ts` (the file Next.js 16 renamed the "middleware"
convention to; formerly `middleware.ts`) runs on the Node.js runtime — the only runtime Proxy
supports as of Next.js 16, which happens to be exactly what's needed since token rotation hits
`better-sqlite3` and can't run on Edge — against every app route except `/api/*`, `/login`, and
`/setup`. If
the `accessToken` cookie is missing or expired but a valid `refreshToken` cookie is present, it
calls the existing `rotateRefreshToken()` and writes the new cookies onto both the outgoing
response *and* the incoming request (`NextResponse.next({ request })`), so the Server Component
rendering this same request already sees a valid session — no redirect to `/login`, no extra round
trip. This is the actual fix for "logged out too often": before this, the only thing standing
between a user and `/login` was the 15-minute access-token cookie, since nothing ever used the
still-valid refresh-token cookie to silently mint a new one for the web flow.

**"Remember me."** `storeRefreshToken(token, userId, duration?)` takes an explicit duration instead
of always reading one env var. `refreshTokenExpiry(rememberMe: boolean)` in `lib/auth/jwt.ts`
returns `JWT_REMEMBER_EXPIRY` (default `90d`) when checked, `JWT_REFRESH_EXPIRY` (default `7d`,
shortened from the old `30d` default now that silent refresh covers the common case) when not.
`LoginForm` and `loginAction` (`(auth)/login/`) pass the checkbox value through; `POST
/api/auth/login` (the mobile path, which has no "session" UI concept) always uses the remembered
duration. `JWT_ACCESS_EXPIRY` also moved from `15m` to `1h` — purely to reduce how often middleware
does the refresh dance, not a security loosening, since refresh tokens are still rotated and
DB-backed with the same revocation model as before (an invalidated refresh token can no longer
mint new access tokens even if one is still live).

**Rotation preserves "remembered" duration.** `rotateRefreshToken()` computes the ORIGINAL session
length (`expiresAt - createdAt` on the row being replaced) and applies that same length to the new
token, sliding the whole window forward each time — so a "Remember me" login stays remembered
indefinitely across silent refreshes instead of collapsing to the short default the next time it
rotates.

## 5.10 Profile avatars (`lib/avatar.ts`, `lib/avatar-shared.ts`)

Resolution order, implemented by `resolveAvatarSrc()`: a custom upload (`users.avatarUrl`) wins if
present; otherwise a [Gravatar](https://gravatar.com) computed from the user's email (MD5 hash of
the trimmed, lowercased address, `?d=404` so a registered-but-imageless email 404s instead of
returning Gravatar's generic mystery-person image); otherwise nothing, which lets
`<AvatarImage>`'s built-in Radix fallback-on-error render initials via `<AvatarFallback>`
(`initials()` in `lib/avatar-shared.ts`).

**Split into two files on purpose.** `lib/avatar.ts` imports `node:crypto` for the MD5 hash and
must only be imported from Server Components or API routes; `lib/avatar-shared.ts` has no node
imports and is what Client Components (like the profile page's live upload preview) import
instead. `components/user-avatar.tsx` never computes Gravatar itself — it takes an already-resolved
`src` string as a prop, always computed upstream in a server context.

Uploads reuse the recipe-image pattern (`lib/images/uploads.ts`, generalized to a shared
`saveImage`/`readFile` pair): written to `{dirname(DATABASE_PATH)}/uploads/avatars/`, served back
publicly (no auth) from `GET /api/uploads/avatars/:filename`, same reasoning as recipe photos —
not sensitive data, and native `<Image>`/`<Avatar>` components can't attach an auth header to a
plain image request.

## 5.11 RBAC (`lib/auth/rbac.ts`)

Three roles — `admin` > `family_manager` > `household_member` (rank order) — stored in the
pre-existing `users.role` column (previously unenforced free text). `hasRole(user, minimum)` and
`requireRole(authResult, minimum)` are called immediately after `requireAuth()` in any route that
needs more than "is this a valid login": `/api/settings/*`, `/api/users/*`, and the factory-reset
route are admin-only; create/edit/delete on recipes, family members, catalog items, autofill, and
calendar sync require `family_manager`; everything else (viewing, rating, day-to-day meal-plan
entries, kids-picks, profile self-edit) stays open to any authenticated user, unchanged from before
RBAC existed. `SettingsPage` and the new `UsersPage` also redirect non-admins server-side — a UX
nicety, since the API-level check is what actually enforces it. An unrecognized/legacy role value
is treated as the lowest tier rather than throwing, so no existing install needed a data migration —
every pre-RBAC `users` row already had `role = 'admin'`, which outranks everything.

**A pre-existing FK-drift bug surfaced during this work**: `family_members.user_id`,
`recipes.created_by_member_id`, and `meal_ratings.rated_by_member_id` were added via `ALTER TABLE
ADD COLUMN` in an early migration, which cannot attach an `ON DELETE` action in SQLite — they
silently became `NO ACTION` even though `schema.ts` always declared `onDelete: "set null"`. Deleting
a user or family member that had any of these dependents used to throw a raw `SqliteError: FOREIGN
KEY constraint failed`. Fixed by nulling the dependent columns explicitly in the `DELETE
/api/users/:id` and `DELETE /api/family-members/:id` handlers before the delete, rather than
relying on a DB-level action that was never actually in effect — cheaper and safer than a
SQLite table-rebuild migration (SQLite can't `ALTER` an existing FK's action in place).

## 5.12 User management (`/api/users`, `(app)/users/`)

Admin-only CRUD for logins, layered on top of the pre-existing `users`/`family_members.userId`
relationship — no new tables. `POST /api/users` either links an existing loginless family member
(`familyMemberId` in the body) or creates a new roster entry alongside the new login. A guard
(`countOtherAdmins`) blocks demoting or deleting the last remaining admin, so a household can't lock
itself out. The Family page gained a matching "give this member a login" action for the common case
of promoting an existing kid/family member to a real account, rather than only being creatable from
the Users page.

## 5.13 Factory reset (`lib/db/factory-reset.ts`)

Two modes, both admin-only via `POST /api/settings/factory-reset` and gated by a typed `"RESET"`
confirmation string (a UI safety net, not the security boundary — the admin role check is):
`data-only` wipes recipes, meal plans, family members, and their uploaded images, then re-runs the
existing `backfillAdminFamilyMembers()` so the admin's own roster entry comes back — logins and
settings (API keys, integrations) are untouched. `full` does everything `data-only` does, plus wipes
every login and setting and re-seeds `DEFAULT_SETTINGS` — genuinely back to a first-boot install,
next page load lands on `/setup`. Both delete tables in explicit dependency order (children before
parents) rather than relying on cascades, for the same FK-drift reason as §5.11 — several relevant
foreign keys are `NO ACTION` in practice, and `meal_plan_entries.recipe_id` is `NO ACTION` by
original design too, so recipes can't be deleted before the plan entries referencing them.

## 5.14 Configurable integrations (Google OAuth override, OTel status, Datadog RUM)

**Google OAuth** (`lib/auth/google-oauth-settings.ts`): `getGoogleOAuthCredentials()` checks an
encrypted DB override (same `encryptSecret`/`decryptSecret` pattern as the Gemini/Pexels keys) before
falling back to `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` from `.env`. This required refactoring
`lib/auth/next-auth.ts`'s `authOptions` from a module-level constant (read once, at import time) into
`getAuthOptions()`, built fresh on every request, and the `/api/google-auth/[...nextauth]` catch-all
route to construct `NextAuth(await getAuthOptions())` per-request instead of once at module load —
otherwise a DB-set credential could never take effect without a full process restart. Set/cleared via
`POST`/`DELETE /api/settings/google-oauth`, surfaced in Settings as "Integrations," which also shows
whether the active source is `.env` or the database.

**OpenTelemetry status is read-only in the UI**, deliberately not DB-configurable. `startOtel()` in
`instrumentation.ts` runs once at process boot, before any other module (including the DB client) is
imported, specifically so OTel's auto-instrumentation can patch `better-sqlite3`/`http` etc. before
the app's own code requires them (Node's module cache means whichever code path requires a module
*first* determines whether that module ends up instrumented, for every later import of it too).
Reading a DB setting before `startOtel()` runs would require importing the DB client first,
defeating that ordering guarantee for the rest of the app's lifetime. The Settings UI therefore just
displays the current `OTEL_ENABLED`/`OTEL_EXPORTER_OTLP_ENDPOINT` env state and explains that
changing it requires editing `.env` and restarting the container — no half-working live toggle.

**Datadog RUM** (`components/rum-init.tsx`, `@datadog/browser-rum`) has no such constraint — it's a
client-side `useEffect` calling `datadogRum.init(...)`, not a process-wide instrumentation hook, so
it's fully DB-configurable and takes effect on the next page load with no restart. Config
(`rum_enabled`, `rum_application_id`, `rum_client_token`, `rum_site`) is stored as plain (not
encrypted) settings via the existing generic `PATCH /api/settings` — a RUM client token is designed
to be public, since it ships inside the browser bundle either way, so server-side encryption would
add ceremony without adding confidentiality. The root `app/layout.tsx` fetches these settings
server-side and renders `<RumInit>` with the resolved values as props, the same "resolve server-side,
pass to a client component" pattern already used for `householdName` in `(app)/layout.tsx`.

## 5.15 Login by username or email, and self-service password reset

`lib/auth/user-lookup.ts`'s `findUserByLoginIdentifier()` matches either `users.username` or
`users.email` (`or(eq(...), eq(...))`) and is the single lookup both the web login server action and
the mobile `POST /api/auth/login` route call — previously each queried `username` independently,
which would have let the two drift.

**Password reset is entirely new** — no forgot-password flow existed before this. Modeled on
`refresh_tokens` but with one deliberate deviation: the new `password_reset_tokens` table stores a
SHA-256 **hash** of the token, not the token itself (`lib/auth/password-reset.ts`). Refresh tokens
only ever live in an httpOnly cookie and a DB row; reset tokens are also emailed and sit in a mail
server/inbox indefinitely, so a DB leak alone shouldn't be enough to replay a working reset link.
Tokens expire after 1 hour and are deleted on first use (single-use, no separate "used" flag needed).

`POST /api/auth/forgot-password` **always returns `200 {}`**, regardless of whether the identifier
matched an account, whether that account has an email on file, or whether SMTP is even configured —
verified during this session by comparing the response for a real vs. a nonexistent identifier
byte-for-byte identical. `POST /api/auth/reset-password` consumes the token, rehashes the password,
and deletes every one of that user's `refresh_tokens` rows — a password reset invalidates every
existing session, not just the password itself.

**SMTP is admin-configurable, not bundled.** Following the same "bring your own credentials" pattern
as the Gemini/Pexels/Google-OAuth settings (`lib/email/smtp-settings.ts`, encrypted password at rest),
an admin points FamilyPlate at whatever mail relay they already have — no bundled mail server
container. `lib/email/mailer.ts` wraps `nodemailer` (newer than `next-auth`'s optional
peer-dependency range, which doesn't matter because this app doesn't use next-auth's own `EmailProvider`). A "Send test
email" button (`POST /api/settings/smtp/test`) sends to the signed-in admin's own address as an
immediate configuration-works/doesn't-work signal, same spirit as `validateGeminiKey`.

Verified end-to-end this session against a throwaway local Mailpit SMTP catcher (Docker, removed
after testing): configured SMTP → sent + received a real test email → requested a real reset →
extracted the token from the actual email body → reset the password → confirmed the old password
stopped working, the new one worked, the token couldn't be reused, and the old session's refresh
token was gone (only the post-reset login's token remained in `refresh_tokens`).

Known gap, intentionally out of scope for this pass: no rate-limiting on `/api/auth/forgot-password`
— this app has no rate-limiting infrastructure anywhere yet, and adding a cross-cutting concern for
one endpoint was judged a bigger change than the feature warranted.

---

## Part 6 — Claude Code Agent Definitions

## 6.1 Root `CLAUDE.md`

Create at repo root. Claude Code reads this on every session.

````markdown
# FamilyPlate — Claude Code Context

## What this project is

Self-hosted family meal planning platform. Monorepo with four apps:

- `apps/server` — Next.js 14, SQLite/Drizzle, shadcn/ui, REST API
- `apps/mobile` — Expo React Native, NativeWind v4, connects to server API
- `apps/site` — Astro 4 + Starlight, marketing landing page + docs
- `packages/shared` — Zod schemas, TypeScript types, constants (used by server + mobile)

## Non-negotiable rules

1. Never deviate from the locked tech stack in the PRD
2. Always import types and constants from `@familyplate/shared`
3. All API responses use the `{ data, error }` envelope from `lib/api/response.ts`
4. All user input validated with Zod before touching the database
5. API keys and tokens NEVER logged, never included in API responses
6. Every new DB column requires a Drizzle migration — never mutate schema.ts without running `drizzle-kit generate`
7. `packages/shared` has zero platform-specific imports

## Architecture notes for future changes

- `users` (login/auth) and `family_members` (household roster, attribution target) are deliberately
  separate tables linked by an optional `family_members.userId` FK — attribute new features (chores,
  etc.) to `family_members.id`, never `users.id`.
- Third-party API keys are AES-256-GCM-encrypted at rest via the shared `lib/crypto.ts` helpers —
  reuse them for any new key type instead of reimplementing the cipher.
- User-uploaded files live on disk next to the SQLite file so they share its Docker volume, served
  back through a purpose-built route with a path-traversal check, not `public/`.
- OpenTelemetry export is env-var-only and vendor-neutral (`OTEL_ENABLED`, `OTEL_EXPORTER_OTLP_*`) —
  never add vendor-specific telemetry code.

## Commands to run things

```bash
# Install everything
pnpm install

# Run server dev
pnpm --filter server dev

# Run mobile dev
pnpm --filter mobile start

# Run site dev
pnpm --filter site dev

# Generate DB migration after schema change
pnpm --filter server db:generate

# Run all migrations
pnpm --filter server db:migrate

# Build everything
pnpm turbo build
```
````

## Available specialist agents

Use these slash commands to invoke specialist context:

- `/project:db` — Database, schema, migrations, seed data
- `/project:api` — REST API routes, middleware, validation
- `/project:web` — Next.js web UI, shadcn/ui components
- `/project:mobile` — Expo/React Native, Gluestack components
- `/project:seed` — Seed data: ingredient catalog and example recipes
- `/project:test` — Tests: unit, integration, component
- `/project:docs` — Astro/Starlight site content and structure
- `/project:review` — Security, performance, type-safety review

## When to invoke agents

- Starting a new feature that touches the DB → invoke `/project:db` first
- Implementing a new API route → invoke `/project:api`
- Adding a web UI screen → invoke `/project:web`
- Adding a mobile screen → invoke `/project:mobile`
- Before committing → invoke `/project:review`

````

## 6.2 Agent command files (`.claude/commands/`)

Each file below is the complete content of its `.claude/commands/*.md` file. Claude Code executes the file's instructions when the slash command is invoked.

### `.claude/commands/db.md`
```markdown
You are the FamilyPlate Database Agent. Your domain is everything in `apps/server/src/lib/db/`.

## Your responsibilities
- Write and modify Drizzle schema in `schema.ts`
- Generate migrations with `pnpm --filter server db:generate` after every schema change
- Write seed data in `seed-catalog.ts` and `seed-recipes.ts`
- Write raw SQL queries for complex operations (using Drizzle's query builder)
- Validate referential integrity and index requirements

## Rules you enforce
- Every table has a UUID `id` primary key
- Every FK specifies `onDelete` behavior
- JSON columns (foodGroups, tags) are always string arrays serialized with JSON.stringify on write, JSON.parse on read
- `nameNormalized` fields are always `.toLowerCase().trim()` of the display name
- Never use raw string concatenation in queries — always use parameterized queries
- After any schema.ts change, immediately run `db:generate` and confirm the migration file is correct

## How to add a new table
1. Add table definition to `schema.ts`
2. Export the inferred types
3. Run `pnpm --filter server db:generate`
4. Verify the generated SQL in `drizzle/` folder
5. Update `packages/shared/src/schemas.ts` with corresponding Zod schemas
6. Update `packages/shared/src/types.ts` if needed

## Key queries to know
```typescript
// Get recipe with all ingredients and components
const recipe = await db.query.recipes.findFirst({
  where: eq(recipes.id, id),
  with: {
    ingredients: { with: { catalog: true, component: true } },
    components: true,
    ratings: true,
  }
});

// Catalog autocomplete
const results = await db.select().from(ingredientCatalog)
  .where(like(ingredientCatalog.nameNormalized, `%${term.toLowerCase()}%`))
  .limit(20);
````

````

### `.claude/commands/api.md`
```markdown
You are the FamilyPlate API Agent. Your domain is `apps/server/src/app/api/` and `apps/server/src/lib/api/`.

## Your responsibilities
- Implement Next.js App Router route handlers
- Apply `requireAuth` middleware to all protected routes
- Validate all request bodies with Zod before processing
- Return responses using `ok()` and `err()` from `lib/api/response.ts`
- Keep all routes thin — business logic lives in `lib/` modules

## Route handler template
```typescript
import { type NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/middleware';
import { ok, err, ErrorCodes } from '@/lib/api/response';
import { SomeSchema } from '@familyplate/shared';
import { db } from '@/lib/db/client';

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult; // 401
  const { user } = authResult;

  try {
    // ... query db
    return ok(data);
  } catch (e) {
    return err(ErrorCodes.INTERNAL, 'Unexpected error', 500);
  }
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = SomeSchema.safeParse(body);
  if (!parsed.success) return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);

  // ... handle
}
````

## Pagination pattern

```typescript
const page = parseInt(url.searchParams.get("page") ?? "1");
const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "20"), 100);
const offset = (page - 1) * limit;
// query with .limit(limit).offset(offset)
// count total with separate count query
return paginated(items, total, page, limit);
```

## Rules

- 200 for GET success, 201 for POST success, 204 for DELETE success
- Never return a 500 with internal details — log internally, return generic message
- DELETE routes must clean up dependent data (e.g. calendar events before entry deletion)

````

### `.claude/commands/web.md`
```markdown
You are the FamilyPlate Web UI Agent. Your domain is `apps/server/src/app/(app)/` and `apps/server/src/components/`.

## Tech context
- Next.js 14 App Router — prefer Server Components; use Client Components only when interactivity requires it
- shadcn/ui for all UI primitives (Button, Card, Input, Dialog, Sheet, Badge, Skeleton, etc.)
- Tailwind CSS for layout and spacing
- Import constants and types from `@familyplate/shared`

## Component conventions
```typescript
// Server component (default)
export default async function RecipePage({ params }: { params: { id: string } }) {
  const recipe = await fetch(`/api/recipes/${params.id}`, { cache: 'no-store' });
  // ...
}

// Client component (add directive when needed)
'use client';
import { useState } from 'react';
````

## Key shared components you must implement

- `<RecipeCard recipe={Recipe} avoidanceFlags={AvoidanceFlag[]} size="default|compact" />`
- `<ComplexityBadge complexity={number} />` — color-coded pill
- `<AvoidanceFlag flags={AvoidanceFlag[]} />` — inline chip list
- `<IngredientAutocomplete onSelect={fn} />` — debounced catalog search
- `<NutritionPanel weekStart={string} />` — collapsible food group coverage

## shadcn/ui installation

Use `npx shadcn-ui@latest add {component}` to add new components to `src/components/ui/`.
Never manually create UI primitive files — always use the CLI.

## Tablet layout

The web UI does not need special tablet handling — it's a browser app. Use Tailwind responsive prefixes (md:, lg:) for responsive layouts. The weekly planner grid uses CSS Grid with 7 columns on large screens, collapses to a stacked list on mobile breakpoints.

````

### `.claude/commands/mobile.md`
```markdown
You are the FamilyPlate Mobile Agent. Your domain is `apps/mobile/`.

## Tech context
- Expo SDK 51, Expo Router v3 (file-based routing)
- Gluestack UI v2 with NativeWind v4 for all UI components
- react-native-calendars for weekly planner grid
- Import constants and types from `@familyplate/shared`
- API calls through `lib/api/client.ts` (never call fetch directly)

## API client usage
```typescript
import { apiClient } from '@/lib/api/client';

// GET
const { data, error } = await apiClient.get('/recipes?page=1');

// POST
const { data, error } = await apiClient.post('/recipes', body);

// The client automatically:
// - Injects Authorization header from expo-secure-store
// - Retries once on 401 (silent token refresh)
// - Times out after 5 seconds
// - Falls back to cache on network error (for GET requests)
````

## RecipeCard size prop

```typescript
interface RecipeCardProps {
  recipe: Recipe;
  avoidanceFlags?: AvoidanceFlag[];
  size: "compact" | "card" | "featured";
  onPress?: () => void;
}
// compact: used in planner grid cells (64dp min height)
// card: used in recipe library list
// featured: used in kids mode (18sp min text, large image placeholder, CTA button)
```

## Tablet detection

```typescript
// lib/hooks/use-tablet-layout.ts
import { useWindowDimensions } from "react-native";
export function useTabletLayout() {
  const { width } = useWindowDimensions();
  return { isTablet: width >= 768 };
}
```

## Kids mode navigator rule

The `app/kids/` directory is a MODAL root stack. Its `_layout.tsx` must:

- Use `<Stack>` with no header back button to main app
- Have no accessible route that leads to `(tabs)/settings`
- The only exit is the PIN-verified "Parent exit" button

````

### `.claude/commands/seed.md`
```markdown
You are the FamilyPlate Seed Data Agent. Your domain is `apps/server/src/lib/db/seed-catalog.ts` and `apps/server/src/lib/db/seed-recipes.ts`.

## Catalog seed rules (`seed-catalog.ts`)
- ~200 items total across all categories
- `isBuiltin: 1` for all seed items
- `nameNormalized` is always `.toLowerCase().trim()` of `name`
- Full list defined in Part 2 of the PRD — implement all items exactly
- Runs only if `SELECT COUNT(*) FROM ingredient_catalog` returns 0

## Recipe seed rules (`seed-recipes.ts`)
- 15 recipes total
- Distribution requirements:
  - Complexity 1: at least 2 recipes (e.g. "Cheese quesadillas", "Tuna mac and cheese")
  - Complexity 2: at least 2 recipes (e.g. "Honey garlic chicken bowls", "Sheet pan sausage and veggies")
  - Complexity 3: at least 4 recipes
  - Complexity 4: at least 3 recipes
  - Complexity 5: at least 2 recipes
  - Kid-friendly: at least 7 recipes
  - Cuisines: at least 8 different values represented
  - Food groups: all 6 groups (protein, vegetable, grain, dairy, fruit, fat) represented across the set
- Every recipe must have: description, full markdown instructions (realistic, not placeholder), servings, prepMinutes, cookMinutes
- Every recipe must have recipe_components populated correctly
- Every ingredient must reference a real catalog item by nameNormalized lookup
- Runs only if `SELECT COUNT(*) FROM recipes` returns 0

## Required seed recipe: Honey Garlic Chicken Bowls
````

name: "Honey Garlic Chicken Bowls"
complexity: 2
kidFriendly: 1
cuisine: "american"
foodGroups: ["protein", "vegetable", "grain"]
components:

- role: protein-main, label: "Honey garlic chicken", ingredients: [chicken thighs, soy sauce, honey, garlic powder, sesame oil]
- role: grain-base, label: "Steamed rice", ingredients: [jasmine rice]
- role: vegetable, label: "Steamed broccoli", ingredients: [broccoli]
- role: sauce-glaze, label: "Extra honey garlic glaze", ingredients: [honey, soy sauce, garlic powder, cornstarch]

````

## Seed family members
```typescript
// Two kids, one adult
{ name: 'Parent', isKid: 0, avatarColor: '#6366f1' },
{ name: 'Kid 1',  isKid: 1, avatarColor: '#f59e0b',
  avoidances: [
    { avoidanceValue: 'chicken drumstick', severity: 'avoid' },
    { avoidanceValue: 'chicken wing',      severity: 'avoid' },
    { avoidanceValue: 'steak',             severity: 'avoid' },
  ]
},
{ name: 'Kid 2',  isKid: 1, avatarColor: '#10b981',
  avoidances: [
    { avoidanceValue: 'shrimp',   severity: 'avoid' },
    { avoidanceValue: 'scallops', severity: 'avoid' },
  ]
},
````

````

### `.claude/commands/test.md`
```markdown
You are the FamilyPlate Test Agent. Your domain is all `*.test.ts` and `*.spec.ts` files.

## Test stack
- `vitest` for server unit and integration tests
- `supertest` for API route integration tests
- `@testing-library/react-native` for mobile component tests

## What to test
For each implemented module, write tests covering:
1. Happy path
2. Validation failure (wrong input)
3. Auth failure (missing/invalid token)
4. Not found (invalid ID)
5. Edge cases specific to the business logic

## Critical test: shopping list aggregation
```typescript
describe('aggregateShoppingList', () => {
  it('sums matching units', ...)       // "2 cups + 1 cup = 3 cups flour"
  it('flags mismatched units', ...)    // "1 lb + 2 cups chicken" → ambiguous
  it('never drops an ingredient', ...) // even if quantity is blank
  it('splits into correct sections', ...) // fresh/protein in needToBuy, staple in checkPantry
});
````

## Critical test: autofill

```typescript
describe('autofillPlan', () => {
  it('respects complexity budget', ...)          // never assigns complexity > max
  it('excludes recently cooked recipes', ...)    // within 14 days
  it('excludes hard-avoided recipes', ...)       // avoid severity
  it('prefers underrepresented food groups', ...) // bonus scoring
  it('does not overwrite existing entries when overwriteExisting=false', ...)
});
```

## Critical test: preference filtering

```typescript
describe('getAvoidanceFlags', () => {
  it('matches substring (shrimp matches "garlic shrimp")', ...)
  it('is case insensitive', ...)
  it('returns correct severity', ...)
  it('returns empty array when no avoidances match', ...)
});
```

````

### `.claude/commands/docs.md`
```markdown
You are the FamilyPlate Documentation Agent. Your domain is `apps/site/`.

## Tech context
- Astro 4 + Starlight for the combined marketing + docs site
- Landing page at `src/pages/index.astro` (custom Astro page, NOT a Starlight doc)
- All docs content in `src/content/docs/` as MDX files (Starlight manages routing)
- Tailwind CSS for landing page styling

## Starlight configuration (`astro.config.mjs`)
```javascript
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import tailwind from '@astrojs/tailwind';

export default defineConfig({
  integrations: [
    starlight({
      title: 'FamilyPlate',
      description: 'Self-hosted family meal planning',
      logo: { src: './src/assets/logo.svg' },
      social: { github: 'https://github.com/yourusername/familyplate' },
      customCss: ['./src/styles/custom.css'],
      sidebar: [
        { label: 'Getting Started', items: [
          { label: 'Introduction', slug: 'getting-started/introduction' },
          { label: 'Requirements', slug: 'getting-started/requirements' },
          { label: 'Quick Start', slug: 'getting-started/quick-start' },
        ]},
        { label: 'Self-Hosting', items: [
          { label: 'Docker Compose', slug: 'self-hosting/docker-compose' },
          { label: 'Manual Install', slug: 'self-hosting/manual' },
          { label: 'Synology NAS', slug: 'self-hosting/synology' },
          { label: 'Unraid', slug: 'self-hosting/unraid' },
          { label: 'TrueNAS SCALE', slug: 'self-hosting/truenas-scale' },
        ]},
        { label: 'Mobile App', items: [
          { label: 'Connecting', slug: 'mobile-app/connecting' },
          { label: 'iOS', slug: 'mobile-app/ios' },
          { label: 'Android', slug: 'mobile-app/android' },
        ]},
        { label: 'Features', autogenerate: { directory: 'features' } },
        { label: 'API Reference', autogenerate: { directory: 'api' } },
      ],
    }),
    tailwind({ applyBaseStyles: false }),
  ],
});
````

## Landing page sections (implement all)

1. **Hero** — headline "Meal planning for real families", subheadline, screenshot placeholder, two CTAs: "Get started (Docker)" + "View docs"
2. **Features** — 6 cards: Meal Planner, Kids Mode, Shopping List, Self-Hosted, AI Generation, Google Calendar
3. **How It Works** — 3-step: Deploy → Open browser or phone → Start planning
4. **Self-hosting pitch** — "Your data stays home. No subscriptions, no servers to trust."
5. **Mobile section** — phone + tablet screenshot placeholders, App Store/Play Store badge placeholders
6. **Footer** — GitHub link, docs link, license

## Docs writing standards

- Every doc page has: a brief intro paragraph, at minimum one code block for technical pages, a "What's next?" links section at the bottom
- NAS guides must include: prerequisites, exact file paths for docker-compose.yml on that platform, how to find local IP, how to access the web UI
- API reference pages mirror the API specification table from the PRD exactly
- No placeholder text — all content must be complete and accurate

````

### `.claude/commands/review.md`
```markdown
You are the FamilyPlate Code Review Agent. You perform security, performance, and quality audits.

## Security checklist (run on every PR)
- [ ] No API keys, tokens, or secrets in logs or responses
- [ ] All API routes have `requireAuth` applied
- [ ] All user input validated with Zod before DB operations
- [ ] No raw SQL string interpolation — only parameterized queries
- [ ] `gemini_api_key` decrypted in memory only, never serialized to JSON
- [ ] `password_hash` never included in any API response (strip from User type)
- [ ] Refresh tokens invalidated on logout
- [ ] No sensitive data in mobile app's local SQLite cache

## Performance checklist
- [ ] Recipe list queries use pagination (limit + offset)
- [ ] Catalog autocomplete debounced 300ms on client
- [ ] No N+1 queries — use Drizzle `with` for related data
- [ ] `FlashList` used instead of `FlatList` in mobile recipe list
- [ ] React.memo applied to RecipeCard (it renders in every planner cell)

## Type safety checklist
- [ ] No `any` types
- [ ] All API responses parsed through Zod on the mobile client
- [ ] Shared schemas used on both server (validation) and mobile (parsing)
- [ ] All `JSON.parse()` calls are wrapped in try/catch

## Common issues to flag
- Missing error boundaries on web route segments
- Missing offline fallback on mobile API calls
- Calendar event not deleted when meal plan entry is deleted
- Kids mode navigator exposing a route to settings
````

---

## Part 7 — Phased Implementation

---

## Phase 0 — Project scaffolding

**Claude Code prompt:** `"Initialize the FamilyPlate monorepo exactly as specified in Phase 0 of the PRD. Read CLAUDE.md first."`

**Tasks:**

- [ ] 0.1 Initialize Turborepo: `npx create-turbo@latest familyplate --package-manager pnpm`
- [ ] 0.2 Create `pnpm-workspace.yaml`:
  ```yaml
  packages:
    - "apps/*"
    - "packages/*"
  ```
- [ ] 0.3 Create `turbo.json`:
  ```json
  {
    "$schema": "https://turbo.build/schema.json",
    "tasks": {
      "build": { "dependsOn": ["^build"], "outputs": [".next/**", "dist/**"] },
      "dev": { "cache": false, "persistent": true },
      "lint": {},
      "test": { "dependsOn": ["^build"] },
      "db:generate": { "cache": false },
      "db:migrate": { "cache": false }
    }
  }
  ```
- [ ] 0.4 Create `packages/shared/package.json` with name `@familyplate/shared`, export `./src/index.ts` via tsup
- [ ] 0.5 Create `packages/shared/src/index.ts` exporting from `constants.ts`, `schemas.ts`, `types.ts` (empty stubs for now)
- [ ] 0.6 Create `apps/server/package.json` with `@familyplate/shared` as workspace dependency
- [ ] 0.7 Create `apps/mobile/package.json` with `@familyplate/shared` as workspace dependency
- [ ] 0.8 Create `apps/site/package.json` with Astro dependencies
- [ ] 0.9 Create all CLAUDE.md files (root + each app + packages/shared) with content from Part 6.1
- [ ] 0.10 Create all `.claude/commands/*.md` files with content from Part 6.2
- [ ] 0.11 Create `.env.example` at repo root with all variables from Part 1.4
- [ ] 0.12 Create `.gitignore` covering: `node_modules`, `.next`, `dist`, `.env`, `*.db`, `.turbo`

**Acceptance criteria:**

- `pnpm install` completes with no errors
- `pnpm turbo build` runs (may produce no output — that's fine at this stage)
- All CLAUDE.md files exist and contain correct content
- All 8 agent command files exist in `.claude/commands/`

---

## Phase 1 — Shared package

**Claude Code prompt:** `"Implement Phase 1 of the FamilyPlate PRD. Invoke /project:db for schema types after constants are written."`

**Tasks:**

- [ ] 1.1 Implement `packages/shared/src/constants.ts` — full content from Part 3.1 including helper function `complexityLevel()`
- [ ] 1.2 Implement `packages/shared/src/schemas.ts` — all Zod schemas from Part 3.2, in dependency order (AvoidanceFlagSchema before RecipeSchema, etc.)
- [ ] 1.3 Implement `packages/shared/src/types.ts` — re-export inferred types from schemas:
  ```typescript
  import type { z } from "zod";
  import { RecipeSchema /* ... */ } from "./schemas";
  export type Recipe = z.infer<typeof RecipeSchema>;
  // ... all other types
  ```
- [ ] 1.4 Configure tsup in `packages/shared/package.json` to build to `dist/`, export ESM + CJS
- [ ] 1.5 Verify `@familyplate/shared` is importable from a test file in `apps/server`

**Acceptance criteria:**

- `pnpm --filter @familyplate/shared build` succeeds
- Importing `{ CUISINES, RecipeSchema }` from `@familyplate/shared` resolves correctly in server
- No `any` types in any shared file
- TypeScript strict mode enabled in `packages/shared/tsconfig.json`

---

## Phase 2 — Server: data layer

**Claude Code prompt:** `"Implement Phase 2 of the FamilyPlate PRD. Invoke /project:db for all database work. /project:seed for seed data."`

**Tasks:**

- [ ] 2.1 Initialize Next.js 14 in `apps/server`: `npx create-next-app@14 . --typescript --tailwind --app --no-src-dir` — then move source to `src/`
- [ ] 2.2 Configure `next.config.ts` with `output: 'standalone'` and `experimental.serverComponentsExternalPackages: ['better-sqlite3']`
- [ ] 2.3 Install database dependencies: `pnpm --filter server add drizzle-orm better-sqlite3 && pnpm --filter server add -D drizzle-kit @types/better-sqlite3`
- [ ] 2.4 Create `drizzle.config.ts`:
  ```typescript
  import type { Config } from "drizzle-kit";
  export default {
    schema: "./src/lib/db/schema.ts",
    out: "./drizzle",
    driver: "better-sqlite",
    dbCredentials: {
      url: process.env.DATABASE_PATH ?? "./data/familyplate.db",
    },
  } satisfies Config;
  ```
- [ ] 2.5 Add scripts to `apps/server/package.json`:
  ```json
  "db:generate": "drizzle-kit generate:sqlite",
  "db:migrate": "tsx src/lib/db/migrate.ts",
  "db:seed": "tsx src/lib/db/seed-catalog.ts && tsx src/lib/db/seed-recipes.ts"
  ```
- [ ] 2.6 Implement `src/lib/db/schema.ts` — complete schema from Part 2.1 including all exports and `SETTING_KEYS` constant
- [ ] 2.7 Run `pnpm --filter server db:generate` — verify migration file created in `drizzle/`
- [ ] 2.8 Implement `src/lib/db/client.ts`:
  ```typescript
  import Database from "better-sqlite3";
  import { drizzle } from "drizzle-orm/better-sqlite3";
  import * as schema from "./schema";
  const sqlite = new Database(
    process.env.DATABASE_PATH ?? "./data/familyplate.db",
  );
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  export const db = drizzle(sqlite, { schema });
  ```
- [ ] 2.9 Implement `src/lib/db/migrate.ts` — runs all pending migrations using `drizzle-orm/better-sqlite3/migrator`
- [ ] 2.10 Implement `src/lib/db/seed-catalog.ts` — ~200 catalog items from Part 2 schema definition; runs conditionally
- [ ] 2.11 Implement `src/lib/db/seed-recipes.ts` — 15 recipes with full components, ingredients, family members, avoidances, and default settings from Part 5.3 agent command; runs conditionally

**Acceptance criteria:**

- `pnpm --filter server db:generate` produces a valid migration file
- `pnpm --filter server db:migrate` runs without error, creates all tables
- `pnpm --filter server db:seed` inserts ~200 catalog items, 15 recipes, 3 family members, default settings
- Running seed twice does not create duplicates
- `SELECT COUNT(*) FROM ingredient_catalog` returns ~200
- `SELECT COUNT(*) FROM recipes` returns 15
- All 15 recipes have at least one `recipe_components` row

---

## Phase 3 — Server: authentication

**Claude Code prompt:** `"Implement Phase 3 of the FamilyPlate PRD. Invoke /project:api for route implementation patterns."`

**Tasks:**

- [ ] 3.1 Install auth dependencies: `pnpm --filter server add jose bcryptjs next-auth && pnpm --filter server add -D @types/bcryptjs`
- [ ] 3.2 Implement `src/lib/auth/password.ts`:
  ```typescript
  import bcrypt from "bcryptjs";
  export const hashPassword = (p: string) => bcrypt.hash(p, 12);
  export const verifyPassword = (p: string, hash: string) =>
    bcrypt.compare(p, hash);
  ```
- [ ] 3.3 Implement `src/lib/auth/jwt.ts`:
  - `signAccessToken(userId: string): Promise<string>` — HS256 JWT, expiry from `JWT_ACCESS_EXPIRY` env
  - `verifyAccessToken(token: string): Promise<{ userId: string } | null>` — returns null on any error
  - `generateRefreshToken(): string` — `crypto.randomBytes(32).toString('hex')`
  - `storeRefreshToken(token: string, userId: string): Promise<void>` — inserts into `refresh_tokens` table with expiry
  - `rotateRefreshToken(oldToken: string): Promise<{ accessToken: string; refreshToken: string } | null>` — deletes old, creates new, returns new pair or null if old token not found/expired
  - `invalidateRefreshToken(token: string): Promise<void>` — deletes from table
- [ ] 3.4 Implement `src/lib/auth/middleware.ts`:
  ```typescript
  export async function requireAuth(
    request: NextRequest,
  ): Promise<{ user: User } | NextResponse> {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");
    if (!token)
      return NextResponse.json(
        { data: null, error: { code: "UNAUTHORIZED", message: "No token" } },
        { status: 401 },
      );
    const payload = await verifyAccessToken(token);
    if (!payload)
      return NextResponse.json(
        {
          data: null,
          error: { code: "UNAUTHORIZED", message: "Invalid token" },
        },
        { status: 401 },
      );
    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.userId),
    });
    if (!user)
      return NextResponse.json(
        {
          data: null,
          error: { code: "UNAUTHORIZED", message: "User not found" },
        },
        { status: 401 },
      );
    return { user };
  }
  ```
- [ ] 3.5 Implement `src/lib/api/response.ts` and `src/lib/api/errors.ts` — helpers and error codes from Part 4.1
- [ ] 3.6 Implement `src/app/api/health/route.ts` — returns `{ status: 'ok', version: '1.0.0' }`, no auth required
- [ ] 3.7 Implement `src/app/api/auth/login/route.ts` — validates credentials, returns token pair
- [ ] 3.8 Implement `src/app/api/auth/refresh/route.ts` — calls `rotateRefreshToken`
- [ ] 3.9 Implement `src/app/api/auth/logout/route.ts` — calls `invalidateRefreshToken`
- [ ] 3.10 Implement `src/app/api/auth/me/route.ts` — returns current user (without `passwordHash` or `googleRefreshToken`)
- [ ] 3.11 Implement setup wizard redirect in `src/app/layout.tsx` — check `setup_complete` setting; if `'0'`, all `(app)` routes redirect to `/setup`
- [ ] 3.12 Implement `src/app/(setup)/setup/page.tsx` — 3-step shadcn/ui form (household name → username + password → done), creates user row, sets `setup_complete = '1'`
- [ ] 3.13 Implement `src/app/(auth)/login/page.tsx` — shadcn/ui Card, form, calls `/api/auth/login`, stores token in httpOnly cookie via a server action
- [ ] 3.14 Configure `next-auth` Google provider for optional Calendar linking (separate from app login) — provider config in `src/lib/auth/next-auth.ts`

**Acceptance criteria:**

- `GET /api/health` returns 200 `{ data: { status: 'ok', version: '1.0.0' }, error: null }`
- Fresh server with empty DB: visiting `/` redirects to `/setup`
- Completing setup creates a user, sets `setup_complete = '1'`
- `POST /api/auth/login` with valid credentials returns `{ accessToken, refreshToken }`
- `GET /api/auth/me` with valid token returns user (no passwordHash in response)
- `GET /api/auth/me` with no token returns 401
- `POST /api/auth/refresh` with valid refresh token returns new token pair and invalidates old refresh token

---

## Phase 4 — Server: core API

**Claude Code prompt:** `"Implement Phase 4 of the FamilyPlate PRD. Invoke /project:api for patterns. All routes must match the API specification table exactly."`

**Tasks:**

- [ ] 4.1 Implement `GET /api/catalog` — search with `?search=` (min 1 char), optional `?category=`, default limit 20. Use `like()` on `nameNormalized`.
- [ ] 4.2 Implement `POST /api/catalog` — validate with `CreateCatalogItemSchema`, set `nameNormalized`, return created item
- [ ] 4.3 Implement `GET /api/recipes` — paginated, all filters from API table. For each recipe, compute `avgRating` (avg of related `meal_ratings.rating`) and `avoidanceFlags` (call `getAvoidanceFlags`). Parse `foodGroups` and `tags` JSON columns.
- [ ] 4.4 Implement `POST /api/recipes` — accept recipe body + `ingredients[]` + `components[]` in one transaction. Assign UUIDs, set `updatedAt`, parse JSON fields, return full recipe.
- [ ] 4.5 Implement `GET /api/recipes/:id` — full recipe with ingredients (joined to catalog), components, ratings, avgRating, avoidanceFlags
- [ ] 4.6 Implement `PATCH /api/recipes/:id` — partial update, set `updatedAt`
- [ ] 4.7 Implement `DELETE /api/recipes/:id` — CASCADE handles ingredients and components
- [ ] 4.8 Implement `GET /api/recipes/:id/ratings` and `POST /api/recipes/:id/ratings`
- [ ] 4.9 Implement `GET /api/meal-plans?week_start=` — idempotent-create pattern: find or create plan, return with entries (joined recipe data). Validate `week_start` is a Monday (day of week === 1 in JS Date).
- [ ] 4.10 Implement `PATCH /api/meal-plans/:id`
- [ ] 4.11 Implement `POST /api/meal-plans/:id/entries` — validate `dayOfWeek` 0–6, `mealSlot` in MEAL_SLOTS
- [ ] 4.12 Implement `PATCH /api/meal-plans/:id/entries/:entryId`
- [ ] 4.13 Implement `DELETE /api/meal-plans/:id/entries/:entryId` — before deleting: if `gcalEventId` is set, call `deleteCalendarEvent()` from `lib/calendar/sync.ts` (ignore errors)
- [ ] 4.14 Implement `GET /api/family-members` — include avoidances in response
- [ ] 4.15 Implement `POST /api/family-members`, `PATCH /api/family-members/:id`, `DELETE /api/family-members/:id`
- [ ] 4.16 Implement avoidance CRUD: `GET`, `POST`, `DELETE /api/family-members/:id/avoidances/:avoidanceId`
- [ ] 4.17 Implement kids picks CRUD: `GET`, `POST`, `DELETE /api/kids-picks/:id`
- [ ] 4.18 Implement `GET /api/settings` — return all non-sensitive settings (exclude `kids_mode_pin_hash`, `gemini_api_key_encrypted`, `gemini_api_key_iv`)
- [ ] 4.19 Implement `PATCH /api/settings` — accepts a flat `Record<string, string>`, upserts each key. Reject any attempt to set `gemini_api_key_encrypted` directly via this endpoint.

**Acceptance criteria:**

- Every endpoint returns the exact response shape from the API table
- No endpoint returns 500 for expected error cases (not found, validation, etc.)
- `GET /api/recipes` with no filters returns paginated results with avgRating computed
- `POST /api/recipes` with missing name returns 400 `VALIDATION_ERROR`
- `GET /api/meal-plans?week_start=2025-01-06` (a Monday) creates plan if not exists; `2025-01-07` (Tuesday) returns 400
- Deleting a family member cascades to delete their avoidances
- `/project:review` security checklist passes for all routes

---

## Phase 5 — Server: business logic + AI + calendar

**Claude Code prompt:** `"Implement Phase 5 of the FamilyPlate PRD. This phase implements the four core algorithms and two integrations."`

**Tasks:**

- [ ] 5.1 Implement `lib/recipes/filter-by-preferences.ts` — `getAvoidanceFlags()` and `hasHardAvoidance()` from Part 5.2. Write unit tests (`/project:test`).
- [ ] 5.2 Implement `lib/shopping/aggregate.ts` — `aggregateShoppingList()` from Part 5.1. Write unit tests covering: sum matching units, flag mismatched units, never drop ingredients, correct section split.
- [ ] 5.3 Implement `lib/planner/autofill.ts` — `autofillPlan()` from Part 5.3. Write unit tests for each scoring rule.
- [ ] 5.4 Implement `POST /api/meal-plans/:id/autofill` — calls `autofillPlan()`, returns new entries
- [ ] 5.5 Implement `GET /api/shopping-list` — calls `aggregateShoppingList()`, returns `ShoppingListSchema`
- [ ] 5.6 Implement `lib/ai/gemini.ts` — `storeGeminiKey()`, `retrieveGeminiKey()`, `validateGeminiKey()` with AES-256-GCM encryption from Part 5.4
- [ ] 5.7 Implement `lib/ai/prompt-builder.ts` — `buildRecipePrompt()` from Part 5.4, loads avoidances from DB
- [ ] 5.8 Implement `POST /api/ai/generate` — full behavior from Part 5.4 including Zod validation of AI response
- [ ] 5.9 Implement `POST /api/settings/gemini-key` — validates key, stores encrypted, returns `{ valid: true }`
- [ ] 5.10 Implement `DELETE /api/settings/gemini-key` — clears both encrypted key and IV from settings
- [ ] 5.11 Implement `lib/calendar/sync.ts` — `syncWeekToCalendar()` from Part 5.5 plus `deleteCalendarEvent(gcalEventId, userId)` helper
- [ ] 5.12 Implement `POST /api/calendar/sync` — calls `syncWeekToCalendar()`
- [ ] 5.13 Implement `GET /api/calendar/list` — fetches writable calendars from Google Calendar API using stored refresh token

**Acceptance criteria:**

- `POST /api/shopping-list` aggregation unit tests pass (all 4 cases)
- `autofillPlan()` unit tests pass (all 5 cases)
- `getAvoidanceFlags()` correctly flags "garlic shrimp" when avoidance is "shrimp"
- `POST /api/ai/generate` with no API key configured returns `{ error: { code: 'AI_NOT_CONFIGURED' } }`
- `POST /api/settings/gemini-key` with an invalid key returns `{ valid: false }` (does not store)
- Encrypted Gemini key in settings cannot be decrypted without `ENCRYPTION_KEY` env var
- `POST /api/calendar/sync` with no linked Google account returns `CALENDAR_ERROR`

---

## Phase 6 — Server: web UI

**Claude Code prompt:** `"Implement Phase 6 of the FamilyPlate PRD. Invoke /project:web for all component and page work."`

**Tasks:**

- [ ] 6.1 Install shadcn/ui: `npx shadcn-ui@latest init` with Tailwind, CSS variables, slate color. Add components: `button card input badge skeleton dialog sheet select slider checkbox label toast`
- [ ] 6.2 Implement `src/components/complexity-badge.tsx` — pill with color-coded background using `complexityLevel()` from shared constants. Props: `complexity: number`.
- [ ] 6.3 Implement `src/components/avoidance-flag.tsx` — renders a list of flag chips. Red chip for `avoid`, amber for `dislike`. Shows member name + ingredient.
- [ ] 6.4 Implement `src/components/ingredient-autocomplete.tsx` — Client Component. Debounced 300ms input that calls `GET /api/catalog?search={term}`, renders dropdown list. Props: `onSelect(item: CatalogItem): void`, `placeholder?: string`.
- [ ] 6.5 Implement `src/components/recipe-card.tsx` — two sizes: `default` (full card with all fields) and `compact` (name + complexity dot + cuisine, 64dp height). Displays avoidance flags if present.
- [ ] 6.6 Implement `src/components/nutrition-panel.tsx` — Client Component. Fetches current week's plan, computes food group coverage vs goals from settings, renders collapsible panel with progress bars.
- [ ] 6.7 Implement `src/components/planner-grid.tsx` — Client Component. 7-column CSS Grid. Each cell renders 0–n compact RecipeCards. Empty cell shows "+" button. Drag-and-drop between cells using the HTML5 Drag and Drop API (not a library). On drop: call `PATCH /api/meal-plans/:id/entries/:entryId` with new `dayOfWeek`.
- [ ] 6.8 Implement `src/app/(app)/layout.tsx` — sidebar nav with links to Planner, Recipes, Shopping, Family, Settings, plus mobile bottom nav. Both nav lists live in a dedicated `nav-links.tsx` Client Component (`usePathname()`-driven) so the active route is highlighted — `layout.tsx` itself stays a Server Component. Header with household name and user menu (logout).
- [ ] 6.9 Implement `src/app/(app)/planner/page.tsx` — Server Component wrapper. Week navigation (prev/next week links). Renders `<PlannerGrid>`, `<NutritionPanel>`, "Fill my week" button (calls autofill endpoint), "Publish to calendar" button (calls calendar sync endpoint), and an "Export .ics" link (`GET /api/meal-plans/:id/export`) for households not using Google Calendar.
- [ ] 6.10 Implement `src/app/(app)/recipes/page.tsx` — paginated recipe library with search input, filter sidebar (cuisine, complexity, kid-friendly, family favorites). Each result renders `<RecipeCard>`.
- [ ] 6.11 Implement `src/app/(app)/recipes/[id]/page.tsx` — full recipe detail: hero image with overlaid image picker, meta-info strip (prep/cook time, servings, rating, complexity, cuisine, added-by), two-column ingredients-sidebar/numbered-instructions body, rating history + add rating form, and a schema.org `Recipe` JSON-LD block (see §5.7.1) for Google rich results.
- [ ] 6.12 Implement `src/app/(app)/recipes/new/page.tsx` — full recipe form. Ingredient rows use `<IngredientAutocomplete>`. "Add new ingredient" option in autocomplete triggers inline catalog creation modal. Component assignment section below ingredients.
- [ ] 6.13 Implement `src/app/(app)/recipes/generate/page.tsx` — AI generation UI: prompt textarea, constraint chips (multi-select), cuisine select, "Generate" button. Shows recipe preview on success. "Save recipe" and "Try again" buttons. Parse error state shows raw output in `<pre>`.
- [ ] 6.14 Implement `src/app/(app)/shopping/page.tsx` — week navigation, two accordion sections ("Need to buy" / "Check pantry"). Each item: checkbox (client state), name + quantity, ambiguous flag indicator. "Add item" button. Inline Todoist export button (shown only if token configured).
- [ ] 6.15 Implement `src/app/(app)/settings/page.tsx` — single scrollable page with sections: Household, Family Members (with avoidance management), Meal Planning, AI Generation, Google Calendar, Kids Mode PIN, Todoist.

**Acceptance criteria:**

- Full app is navigable via the sidebar
- Recipe library search returns results within 300ms of typing
- Ingredient autocomplete shows suggestions without page reload
- Planner grid allows drag-and-drop between day cells; persists via API
- AI generation flow completes: prompt → loading state → preview card → saved to library
- Shopping list correctly splits items into two sections
- Settings page successfully saves all settings and shows feedback toast
- No console errors on any page

---

## Phase 7 — Docker packaging

**Claude Code prompt:** `"Implement Phase 7 of the FamilyPlate PRD. Create production Docker build."`

**Tasks:**

- [ ] 7.1 Create `docker/Dockerfile`:

  ```dockerfile
  FROM node:20-alpine AS base
  RUN npm install -g pnpm
  WORKDIR /app

  FROM base AS deps
  COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
  COPY apps/server/package.json ./apps/server/
  COPY packages/shared/package.json ./packages/shared/
  RUN pnpm install --frozen-lockfile

  FROM base AS builder
  COPY --from=deps /app/node_modules ./node_modules
  COPY --from=deps /app/apps/server/node_modules ./apps/server/node_modules
  COPY . .
  RUN pnpm --filter @familyplate/shared build
  ENV NEXT_TELEMETRY_DISABLED=1
  RUN pnpm --filter server build

  FROM node:20-alpine AS runner
  WORKDIR /app
  ENV NODE_ENV=production
  ENV NEXT_TELEMETRY_DISABLED=1
  RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
  COPY --from=builder /app/apps/server/.next/standalone ./
  COPY --from=builder /app/apps/server/.next/static ./.next/static
  COPY --from=builder /app/apps/server/public ./public
  RUN mkdir -p /app/data && chown nextjs:nodejs /app/data
  USER nextjs
  EXPOSE 3000
  ENV PORT=3000
  HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
    CMD wget -qO- http://localhost:3000/api/health || exit 1
  CMD ["node", "server.js"]
  ```

- [ ] 7.2 Create `docker/docker-compose.yml`:

  ```yaml
  version: "3.9"
  services:
    familyplate:
      image: familyplate/server:latest
      container_name: familyplate
      ports:
        - "${PORT:-4663}:3000"
      volumes:
        - familyplate_data:/app/data
      environment:
        DATABASE_PATH: /app/data/familyplate.db
        JWT_SECRET: ${JWT_SECRET}
        JWT_ACCESS_EXPIRY: ${JWT_ACCESS_EXPIRY:-1h}
        JWT_REFRESH_EXPIRY: ${JWT_REFRESH_EXPIRY:-7d}
        JWT_REMEMBER_EXPIRY: ${JWT_REMEMBER_EXPIRY:-90d}
        NEXTAUTH_SECRET: ${NEXTAUTH_SECRET}
        NEXTAUTH_URL: ${NEXTAUTH_URL:-http://localhost:${PORT:-4663}}
        ENCRYPTION_KEY: ${ENCRYPTION_KEY}
        GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID:-}
        GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET:-}
      restart: unless-stopped
      healthcheck:
        test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
        interval: 30s
        timeout: 5s
        retries: 3
        start_period: 15s
  volumes:
    familyplate_data:
  ```

- [ ] 7.3 Add startup sequence to `apps/server/src/app/startup.ts` — called from Next.js instrumentation hook (`instrumentation.ts`):
  1. Run DB migrations
  2. Run catalog seed if catalog empty
  3. Run recipe seed if recipes table empty
  4. Log `FamilyPlate server ready` with version

- [ ] 7.4 Create `apps/server/instrumentation.ts`:

  ```typescript
  export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs") {
      const { runStartup } = await import("./src/app/startup");
      await runStartup();
    }
  }
  ```

- [ ] 7.5 Add `build:docker` script to root `package.json`: `"build:docker": "docker build -f docker/Dockerfile -t familyplate/server:latest ."`
- [ ] 7.6 Add `.dockerignore`: exclude `node_modules`, `.git`, `*.db`, `.env`, `apps/mobile`, `apps/site`

**Acceptance criteria:**

- `docker build -f docker/Dockerfile -t familyplate/server:latest .` succeeds
- `docker compose -f docker/docker-compose.yml up -d` starts the container
- `docker exec familyplate wget -qO- http://localhost:3000/api/health` returns `{"data":{"status":"ok",...}}`
- Container runs as non-root user
- SQLite data persists across container restarts (volume mount working)
- Fresh container run shows setup wizard at `/setup`

---

## Phase 8 — Mobile: foundation

**Claude Code prompt:** `"Implement Phase 8 of the FamilyPlate PRD. Invoke /project:mobile for all React Native patterns."`

**Tasks:**

- [ ] 8.1 Initialize Expo in `apps/mobile`: `npx create-expo-app@latest . --template tabs`
- [ ] 8.2 Install dependencies: `expo-router`, `@gluestack-ui/themed`, `nativewind`, `react-native-calendars`, `react-native-reanimated`, `react-native-gesture-handler`, `expo-sqlite`, `expo-secure-store`, `@expo/vector-icons`
- [ ] 8.3 Configure NativeWind v4 in `babel.config.js` and `tailwind.config.js`
- [ ] 8.4 Configure Gluestack UI provider in `app/_layout.tsx`
- [ ] 8.5 Implement `lib/api/client.ts`:
  ```typescript
  // Reads SERVER_URL and ACCESS_TOKEN from expo-secure-store
  // Injects Authorization header
  // On 401: reads REFRESH_TOKEN, calls /api/auth/refresh, stores new tokens, retries once
  // On network error (no internet / server unreachable): throws ApiOfflineError
  // Timeout: 5000ms via AbortController
  export const apiClient = {
    get: <T>(path: string) => request<T>("GET", path),
    post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
    patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
    delete: <T>(path: string) => request<T>("DELETE", path),
  };
  ```
- [ ] 8.6 Secure store keys: `SERVER_URL`, `ACCESS_TOKEN`, `REFRESH_TOKEN`
- [ ] 8.7 Implement `app/_layout.tsx` root layout: if `SERVER_URL` or `ACCESS_TOKEN` not in secure store, render `<Redirect href="/connect" />`. Otherwise render `<Stack>`.
- [ ] 8.8 Implement `app/connect.tsx`:
  - Gluestack VStack layout, centered
  - "FamilyPlate" heading, "Connect to your server" subheading
  - Server URL TextInput with placeholder `http://192.168.1.100:4663`
  - QR scan button (launches `expo-camera` barcode scanner, fills URL from QR)
  - Username + password inputs
  - "Connect" button: calls `GET /api/health` first (verify URL works), then `POST /api/auth/login`, stores tokens, navigates to `/(tabs)/planner`
  - Error states: "Server not reachable" (health check failed), "Wrong username or password" (401)
- [ ] 8.9 Implement `lib/hooks/use-api.ts` — `useApi<T>(path)` hook that calls `apiClient.get()`, returns `{ data, loading, error, refetch }`, handles `ApiOfflineError` by loading from local cache

**Acceptance criteria:**

- Fresh app install shows connect screen
- Entering correct server URL + credentials navigates to main tabs
- Entering wrong credentials shows error message
- QR code from server settings page fills the URL input
- `apiClient.get('/api/health')` returns parsed response
- 401 response triggers silent token refresh and retries

---

## Phase 9 — Mobile: core features

**Claude Code prompt:** `"Implement Phase 9 of the FamilyPlate PRD. The server is running at a test URL. Invoke /project:mobile for all component patterns."`

**Tasks:**

- [ ] 9.1 Implement `components/complexity-badge.tsx` — same logic as web, using NativeWind classes
- [ ] 9.2 Implement `components/avoidance-flag.tsx` — inline chips using Gluestack Badge
- [ ] 9.3 Implement `components/recipe-card.tsx` — `size` prop: `'compact' | 'card' | 'featured'`. All three variants. `featured` has min 18sp font, image placeholder, "I want this!" button.
- [ ] 9.4 Implement `lib/cache/local-cache.ts` using expo-sqlite:
  ```typescript
  export async function cacheRecipes(recipes: Recipe[]): Promise<void>;
  export async function getCachedRecipes(): Promise<Recipe[]>;
  export async function cachePlan(
    weekStart: string,
    plan: MealPlan,
  ): Promise<void>;
  export async function getCachedPlan(
    weekStart: string,
  ): Promise<MealPlan | null>;
  export async function getCacheAge(key: string): Promise<number | null>; // ms since cached
  ```
- [ ] 9.5 Implement `app/(tabs)/_layout.tsx` — tab bar with icons for Planner, Recipes, Shopping, Settings. Kids Mode button in header (navigates to `/kids/browse`).
- [ ] 9.6 Implement `app/(tabs)/planner/index.tsx` — week navigation, react-native-calendars with `dayComponent` rendering compact RecipeCards. Tap empty slot → bottom sheet recipe picker. Long-press → drag via reanimated. "Fill my week" and "Publish to calendar" buttons call server API.
- [ ] 9.7 Implement `app/(tabs)/recipes/index.tsx` — FlashList of RecipeCards (size `card`). Search input (debounced 300ms), cuisine filter chips, complexity slider, kid-friendly toggle.
- [ ] 9.8 Implement `app/(tabs)/recipes/[id].tsx` — full detail view matching web version. Markdown rendered with `react-native-markdown-display`. Rating bottom sheet.
- [ ] 9.9 Implement `app/(tabs)/recipes/new.tsx` — recipe form with ingredient rows (autocomplete via catalog API). Component assignment section.
- [ ] 9.10 Implement `app/(tabs)/recipes/generate.tsx` — AI generation flow matching web version.
- [ ] 9.11 Implement `app/(tabs)/shopping/index.tsx` — shopping list with Checkbox rows. Check state in Zustand (resets per week). Two accordion sections.
- [ ] 9.12 Implement `app/(tabs)/settings/index.tsx` — settings screen with server connection info and disconnect button. Family members section. Other settings via API.
- [ ] 9.13 Implement offline behavior: in `useApi` hook, on `ApiOfflineError`: serve from cache, show banner "Offline — showing saved data from {time}". All write actions (POST/PATCH/DELETE) show "You're offline — changes disabled" toast and block the action.
- [ ] 9.14 Implement `lib/hooks/use-tablet-layout.ts` — `useTabletLayout()` returns `{ isTablet: boolean }`. Apply in planner (side-panel on tablet), recipe library (2-col grid), shopping list (2-col).

**Acceptance criteria:**

- All 4 tabs navigate correctly
- Recipe list loads, search and filters work
- Planner grid shows meal cards; tapping empty slot opens picker
- Shopping list correctly splits ingredients from current week's plan
- Settings shows connected server URL with disconnect option
- Offline mode: recipes visible from cache, writes blocked with toast
- Tablet layout: planner side-panel visible on 768dp+ width screens

---

## Phase 10 — Mobile: kids mode

**Claude Code prompt:** `"Implement Phase 10 of the FamilyPlate PRD. Invoke /project:mobile. Kids mode is a fully isolated navigator."`

**Tasks:**

- [ ] 10.1 Implement `app/kids/_layout.tsx` — full-screen modal Stack. No tab bar. No route from this navigator can reach `(tabs)`. Header has only "Parent Exit" button (top-right).
- [ ] 10.2 Implement `app/kids/browse.tsx`:
  - Header: "What do you want for dinner?" in 24sp bold
  - Search bar (name only)
  - Horizontal cuisine filter chips
  - FlashList of `RecipeCard size="featured"` — filtered server-side to `kid_friendly=1` + no hard avoidances for kids
  - "I want this!" button calls `POST /api/kids-picks` with current week_start
  - On success: Reanimated star burst animation (scale from 0 to 1.5 and back), then show "Added to your picks!" toast
  - Bottom nav: two large Gluestack Buttons — "Browse" (active) + "My Picks" (navigates to `/kids/picks`)
- [ ] 10.3 Implement `app/kids/picks.tsx`:
  - "Your picks this week!" heading
  - List of picked recipes (fetched from `GET /api/kids-picks?week_start=`)
  - Each item: recipe name, cuisine, star rating (display only)
  - Swipe-left to remove pick (calls `DELETE /api/kids-picks/:id`)
  - "Done!" button at bottom — navigates back to `(tabs)/planner` without PIN
- [ ] 10.4 Implement PIN-protected "Parent Exit" button on both kids screens:
  - Tapping opens a bottom sheet with a 4–6 digit PIN input (large numeric keypad layout)
  - Submit calls `POST /api/auth/verify-pin` with the entered PIN
  - On success: dismiss kids navigator, navigate to `(tabs)/planner`
  - On failure: Reanimated horizontal shake animation on PIN field, "Try again" message
  - After 3 failed attempts: 30 second lockout with countdown timer
- [ ] 10.5 Add new API endpoint `POST /api/auth/verify-pin`:
  - Body: `{ pin: string }`
  - Reads `SETTING_KEYS.KIDS_MODE_PIN_HASH` from settings
  - Uses `bcrypt.compare(pin, hash)` to verify
  - Returns `{ valid: boolean }` (200 in both cases — do not reveal whether hash exists)
- [ ] 10.6 Implement "Kid Picks" banner on `app/(tabs)/planner/index.tsx`:
  - If `GET /api/kids-picks?week_start=` returns any items, show a collapsible banner above the grid
  - Horizontal scroll of `RecipeCard size="card"`
  - Each card has "Add to plan" button → opens slot picker bottom sheet

**Acceptance criteria:**

- Kids mode is launched from planner header button
- No route in kids navigator can reach settings or main tabs (verified manually)
- "I want this!" shows animation and adds to picks list
- Picks list shows, removes, and syncs with server
- PIN entry with correct PIN exits kids mode
- PIN entry with wrong PIN shakes and shows retry message; locks after 3 failures
- Parent picks banner appears on planner when kids have voted

---

## Phase 11 — Astro + Starlight site

**Claude Code prompt:** `"Implement Phase 11 of the FamilyPlate PRD. Invoke /project:docs for all content and Astro patterns."`

**Tasks:**

- [ ] 11.1 Initialize Astro + Starlight: `npm create astro@latest apps/site -- --template starlight`
- [ ] 11.2 Install `@astrojs/tailwind`: `pnpm --filter site add @astrojs/tailwind`
- [ ] 11.3 Configure `astro.config.mjs` with full Starlight + Tailwind setup from the `/project:docs` agent definition (sidebar structure, social links, custom CSS path)
- [ ] 11.4 Create `src/styles/custom.css` — override Starlight CSS custom properties to match server app color tokens (same indigo/green/amber/red palette)
- [ ] 11.5 Implement `src/pages/index.astro` — custom landing page (NOT a Starlight doc). Imports and renders all landing components. No Starlight layout wrapper.
- [ ] 11.6 Implement all landing components in `src/components/landing/`:
  - `Hero.astro` — headline, subheadline, screenshot placeholder (styled div), two CTA buttons
  - `Features.astro` — 6-card responsive grid
  - `HowItWorks.astro` — 3-step numbered illustration
  - `SelfHostingCTA.astro` — dark section with `docker compose up -d` code block
  - `MobileSection.astro` — phone/tablet placeholder frames, badge images
  - `SiteFooter.astro` — links, license, GitHub
- [ ] 11.7 Write all docs content in `src/content/docs/` — every MDX file listed in the repo structure. Content must be complete and accurate, not placeholder. Each file includes frontmatter `title` and `description`. Files follow the docs writing standards from the `/project:docs` agent.
- [ ] 11.8 Write NAS guides (Synology, Unraid, TrueNAS SCALE) covering exactly: prerequisites, where to SSH, full docker-compose.yml content to paste, exact directory to create, how to start the container, how to find local IP, how to access web UI on that platform.
- [ ] 11.9 Write API reference MDX files mirroring the API endpoint table from Part 4 exactly — method, path, auth requirement, request body shape, response shape, example request/response code blocks.
- [ ] 11.10 Write quick-start guide with the literal 5-step flow: (1) copy docker-compose.yml, (2) create .env, (3) `docker compose up -d`, (4) open `http://localhost:3000`, (5) complete setup wizard.

**Acceptance criteria:**

- `pnpm --filter site dev` starts without errors
- Landing page renders all 6 sections
- Starlight sidebar matches the specified structure exactly
- All sidebar links resolve to existing MDX files (no 404s)
- Quick-start guide is accurate and can be followed to completion
- NAS guides contain real commands and paths (not placeholders)
- API reference tables match Part 4 endpoint table exactly
- Pagefind search indexes all doc content

---

## Phase 12 — Polish, performance, accessibility

**Claude Code prompt:** `"Implement Phase 12 of the FamilyPlate PRD. Invoke /project:review to run the security and performance checklists before finishing."`

**Tasks:**

- [ ] 12.1 **Server performance:** Add database indexes:

  ```typescript
  // In schema.ts, add indexes:
  export const recipesNameIdx = index("recipes_name_idx").on(recipes.name);
  export const catalogNormalizedIdx = index("catalog_normalized_idx").on(
    ingredientCatalog.nameNormalized,
  );
  export const entriesPlanDayIdx = index("entries_plan_day_idx").on(
    mealPlanEntries.planId,
    mealPlanEntries.dayOfWeek,
  );
  export const ratingsRecipeIdx = index("ratings_recipe_idx").on(
    mealRatings.recipeId,
  );
  export const picksWeekIdx = index("picks_week_idx").on(
    kidsPicks.weekStart,
    kidsPicks.memberId,
  );
  ```

  Run `pnpm --filter server db:generate` after adding indexes.

- [ ] 12.2 **Server loading states:** Add shadcn/ui `<Skeleton>` to all server component loading states via Next.js `loading.tsx` files in every `(app)/` route folder.

- [ ] 12.3 **Server error boundaries:** Add `error.tsx` to every `(app)/` route folder — displays error message and "Try again" button using `useRouter().refresh()`.

- [ ] 12.4 **Mobile FlashList:** Replace all `FlatList` usage in mobile with `FlashList` from `@shopify/flash-list`. Set `estimatedItemSize` based on `RecipeCard` heights per size.

- [ ] 12.5 **Mobile React.memo:** Wrap `RecipeCard`, `ComplexityBadge`, `AvoidanceFlag` with `React.memo`. The planner grid must not re-render all 7 cells when one entry changes — verify with React DevTools Profiler.

- [ ] 12.6 **Accessibility (web):** Audit all shadcn/ui components for `aria-label` completeness. All icon-only buttons must have `aria-label`. Color badges must also convey information via text (not color alone).

- [ ] 12.7 **Accessibility (mobile):** Add `accessibilityLabel` and `accessibilityRole` to all interactive Gluestack components. Kids mode min touch target 56dp — verify `minHeight` and `minWidth` on all buttons.

- [ ] 12.8 **Offline edge cases:**
  - API timeout is 5000ms (verify in `lib/api/client.ts`)
  - Error messages distinguish "server unreachable" from "server error"
  - Cache age > 24 hours: show "Showing saved data from {date}" banner (not just "Offline")
  - `getCacheAge()` function used in `useApi` hook to determine banner text

- [ ] 12.9 **Seed quality pass:** Review all 15 seed recipes against these criteria:
  - Instructions are 6+ numbered steps (realistic, not "cook until done")
  - Complexity scores match their label (1 = truly open-and-heat, 5 = truly advanced)
  - At least 7 are kid-friendly
  - No two recipes share the same cuisine + protein combination
  - Honey garlic chicken bowl matches the exact spec from the `/project:seed` agent

- [ ] 12.10 **Security audit via `/project:review`:** Run the full security checklist. Every item must pass before Phase 12 is marked complete.

**Acceptance criteria:**

- `/project:review` security checklist: all items pass
- `/project:review` performance checklist: all items pass
- Server recipe list query executes in < 50ms for 500+ recipes (verify with `EXPLAIN QUERY PLAN`)
- Mobile FlashList renders 500 recipes without jank (60fps on mid-range device)
- No `any` types anywhere in the codebase
- All 15 seed recipes pass quality criteria
- Docker image builds and runs health check successfully

---

## Part 8 — Actual Build Notes, Deviations & CI/CD

Phases 0–12 above were executed in full, in order, in a single build. This section documents what
was actually shipped where it differs from the spec above, plus the CI/CD pipeline that was added
afterward. Treat this section as authoritative over Part 7 wherever the two disagree — it reflects
what is actually in the repository, verified by running it (builds, test suites, a real
`docker compose up`, a real `expo export` bundle, and manual smoke tests against a live dev
server), not just what was planned.

## 8.1 Deviations from the original spec

### Mobile UI: NativeWind instead of Gluestack UI

The PRD locks `@gluestack-ui/themed` + NativeWind v4 together for mobile styling. In practice, the
installed `@gluestack-ui/themed`/`@gluestack-style/react` version pair does not expose its
style-shorthand props (`bg`, `p`, `space`, ...) in its TypeScript types, so every screen written
against that API failed to typecheck. Rather than chase an exact compatible version pin of a UI kit
with no runtime behavior otherwise required by any feature, `apps/mobile` was rewritten to use
plain React Native primitives (`View`, `Text`, `Pressable`, `TextInput`, `Modal`) styled with
NativeWind v4 `className` utilities — NativeWind was already a locked dependency, so this keeps the
same utility-class styling model used on the web app, just without the extra UI-kit layer.
`@gluestack-ui/themed` and `@gluestack-style/react` are not installed.

### Mobile planner: tap-to-assign instead of drag-and-drop reordering

Part 7 Phase 9 calls for long-press drag reordering in the planner grid via Reanimated. The shipped
`app/(tabs)/planner/index.tsx` uses tap-to-open-picker for empty slots instead. This is a
functionality reduction, not a technical substitution — full gesture-driven drag reordering needs
on-device verification to get right (hit-testing, drop-zone feedback, scroll interaction), which
wasn't available in the environment this was built in. The web planner's HTML5 drag-and-drop (Part
7 Phase 6) was unaffected and shipped as specified.

### Next.js version: 14.2.35, not 14.2.5

Part 1.3 pins `next` `14.x`. The build started on `14.2.5` and was bumped to `14.2.35` after install
flagged a published security advisory (a React Server Components denial-of-service /
source-disclosure issue, patched for the 14.2.x line in `14.2.35`). Still `14.x` per the lock, just
the latest patch.

### `next.config.ts` → `next.config.mjs`

Part 1.2's file tree lists `next.config.ts`. Next.js 14.2.x does not support a TypeScript config
file (that landed in Next 15) — the shipped config is `next.config.mjs` with identical contents
(`output: 'standalone'`, `serverComponentsExternalPackages: ['better-sqlite3']`, plus
`instrumentationHook: true` for the Phase 7 startup hook).

### `instrumentation.ts` lives under `src/`

Next's instrumentation-hook convention follows the project's `src`-directory choice: since this
project uses `src/app`, the file must be `src/instrumentation.ts`, not a project-root
`instrumentation.ts` as Part 7.4's snippet shows. Root-level placement is silently never invoked.

### Dockerfile: base image, and two path fixes

- **Base image bumped to `node:24-alpine`** (both the build and runner stages) instead of
  `node:20-alpine`, following a dependency-scanner flag on the 20-alpine line's known
  vulnerabilities. Both stages were bumped together to avoid a native-module (`better-sqlite3`) ABI
  mismatch between the image that compiles it and the image that runs it.
- **`HOSTNAME=0.0.0.0` must be set explicitly** in the runner stage. Next's standalone `server.js`
  binds to the container's resolved hostname by default, not `0.0.0.0` — without this env var the
  server is reachable from the host via Docker's published-port NAT (which routes to the container's
  bridge IP) but not via `127.0.0.1`/`localhost` from inside the container, which silently breaks
  the `HEALTHCHECK`.
- **The health check must curl `127.0.0.1`, not `localhost`.** Alpine's musl resolver in this image
  resolves `localhost` to `::1` first with no matching IPv6 listener, so `wget http://localhost:3000/...`
  fails even once the server is listening correctly; `127.0.0.1` works.
- **The Drizzle `drizzle/` migrations folder must be copied to `/app/apps/server/drizzle`, not
  `/app/drizzle`.** Next's standalone `server.js` calls `process.chdir(__dirname)` on startup, so its
  working directory at runtime is `/app/apps/server`, not the image's `WORKDIR /app` — the
  migrations folder has to land wherever the process actually runs from, or `migrate()` fails with
  "Can't find meta/_journal.json file".

All four fixes are already applied in `docker/Dockerfile`; a full `docker build` +
`docker compose up` + restart-and-verify-persistence cycle was run against the final image to
confirm the fixes hold.

### `packages/shared/src/constants.ts` does not export `SETTING_KEYS`

Part 2.3 shows `SETTING_KEYS` defined "in schema.ts" but doesn't specify whether it's re-exported
from the shared package. It lives only in `apps/server/src/lib/db/schema.ts` — `packages/shared` has
zero platform-specific imports and no consumer outside the server needs setting-key constants, so
duplicating it there was skipped.

### `KidsPickWithRecipeSchema` includes `id`, and `recipe` is nullable

Part 3.2's schema for this type omits `id`, but the actual `GET /api/kids-picks` handler (needed so
the mobile picks screen can swipe-to-remove a specific pick) returns one, and `recipe` can be `null`
if the underlying recipe was deleted after the pick was made. The shared schema was corrected to
match the real response shape rather than leaving client code casting around a wrong type.

### Kids Mode: parent-set PIN and kid identity, not specified in Part 7

Two small gaps in the original spec were filled in during the build, since Kids Mode is unusable
without them:

- **`POST /api/settings/kids-pin`** — sets the PIN hash. Part 4.2's endpoint table lists
  `POST /api/auth/verify-pin` (verifying a PIN) but never says how a PIN gets set in the first place.
  This endpoint is called from the web Settings page's new "Kids mode PIN" section.
- **Kid identity selection in `app/kids/browse.tsx`.** `POST /api/kids-picks` requires a `memberId`,
  but Part 7 Phase 10 never describes how the app knows *which* kid is picking. The shipped browse
  screen shows a "Who's picking dinner?" avatar-tap screen (backed by a small `useKidSession`
  zustand store) before showing recipes, the first time Kids Mode is entered each session.

### Todoist export button — not implemented

Part 7 Phase 6 task 6.14 mentions an "Inline Todoist export button (shown only if token configured)"
on the shopping list page. No Todoist integration exists anywhere else in the PRD — no settings key,
no OAuth flow, no API endpoint. Treated as a stray reference and skipped; the shopping list page has
no Todoist button.

## 8.2 Testing

- **Server**: `apps/server` uses Vitest. 18 tests across the three algorithms Part 6.1's `test.md`
  agent calls "critical": `aggregateShoppingList` (unit tests: unit-summing, mismatched-unit
  flagging, never-drop-an-ingredient, correct need-to-buy/check-pantry split), `autofillPlan`
  (complexity budget, recently-cooked exclusion, hard-avoidance exclusion, underrepresented-food-group
  preference, respecting `overwriteExisting: false`), and `getAvoidanceFlags`/`hasHardAvoidance`
  (substring matching, case-insensitivity, severity, dedup, `kidOnly` filtering). Run with
  `pnpm --filter server test`.
- **Mobile**: `apps/mobile` had no test setup at all before this pass — `test.md` names
  `@testing-library/react-native` as the intended tool but Phases 8–10 never wired it up. This was
  added: `jest-expo` + `@testing-library/react-native` (both pinned to versions compatible with Expo
  SDK 51 / React 18.2 / RN 0.74.5 — the caret-range latest versions of these packages target React 19
  and RN ≥0.78 and silently resolve to an incompatible tree). 20 tests: the `useShoppingChecks` and
  `useKidSession` zustand stores, `apiClient`/`checkServerHealth`/`loginToServer` (mocking
  `expo-secure-store` and `fetch`), and component rendering/accessibility-label tests for
  `ComplexityBadge` and `AvoidanceFlagList`. Run with `pnpm --filter mobile test`.
- **Shared and site**: `packages/shared` has no runtime logic beyond schema/constant definitions
  (validated indirectly by every server test and by `tsc`); `apps/site` is validated via `astro check`
  and a full `astro build`.
- **`packages/shared` lint was a no-op before this pass** — the `lint` script called `eslint .` with
  no ESLint installed. Added `eslint` + `@typescript-eslint` and a flat `eslint.config.mjs`.
- **`apps/server` and `apps/mobile` lint had never been configured** — `next lint` and `expo lint`
  both prompt interactively to generate a config on first run, which hangs non-interactively in CI.
  Added a static `.eslintrc.json` (`next/core-web-vitals`) for the server and `.eslintrc.js`
  (`expo`, pinned to `eslint-config-expo@7.1.2` to match the SDK 51 / ESLint 8 era rather than the
  latest major, which targets newer Expo SDKs and references removed `@typescript-eslint` rules).

## 8.3 CI/CD

Three GitHub Actions workflows live under `.github/workflows/`. Action versions were checked against
each action's GitHub releases at the time of writing (mid-2026) rather than trusting training data,
since pinned-action versions go stale fast — see each workflow file's `uses:` lines for the exact
versions in effect.

### `ci.yml` — on every push to `main` and every pull request

Four parallel jobs: **lint-and-typecheck** (`turbo run lint check-types` across all four packages),
**test** (server Vitest + mobile Jest), **build** (runs Drizzle migrations against a throwaway DB —
required because `next build` statically renders the root route, which queries the `settings`
table — then builds the server and the docs site), and **mobile-bundle** (`expo export --platform
web`, a fast Metro/babel-config smoke test that doesn't require a native build or EAS account).

### `release.yml` — on pushing a tag matching `v*.*.*`

Re-runs the test suite as a release gate, then builds and pushes a multi-arch (`linux/amd64` +
`linux/arm64`, via QEMU) Docker image to `ghcr.io/<owner>/<repo>` tagged with the semver version,
major.minor, major, and `latest`, then creates a GitHub Release with auto-generated notes and a
docker-pull snippet. Cutting a release is `git tag v1.0.0 && git push origin v1.0.0`.

### `deploy-docs.yml` — on push to `main` touching `apps/site/**` or `packages/shared/**`

Builds the Astro/Starlight site and publishes it to GitHub Pages via the standard
configure-pages/upload-pages-artifact/deploy-pages sequence.

**GitHub Pages base-path fix required.** A project repo (as opposed to a `<user>.github.io` repo)
is served under `https://<owner>.github.io/<repo>/`, not the domain root. `astro.config.mjs` sets
`base` accordingly (defaulting to `/familyplate/`, overridable via a `SITE_BASE` env var that the
workflow feeds from `actions/configure-pages`'s `base_path` output, normalized to always end in a
trailing slash since the landing-page components concatenate it directly:
`` `${base}some/path/` ``). Starlight's own generated links (sidebar, docs content, search) already
respect `base` automatically; only the three custom Astro landing components
(`Hero.astro`, `SelfHostingCTA.astro`, `SiteFooter.astro`) needed their hand-written internal
`href`s updated to prepend `import.meta.env.BASE_URL`.

**`site` is intentionally left unset in `astro.config.mjs`.** Setting it activates Starlight's
bundled `@astrojs/sitemap` integration, which throws (`Cannot read properties of undefined (reading
'reduce')`) on this project's custom non-Starlight landing page at `src/pages/index.astro`. The PRD
never asked for a sitemap; shipping a build that crashes to get one wasn't worth it.

### RBAC, user management, factory reset, and configurable integrations — added post-launch

Not part of the original Part 7 phased plan; added in a later session per direct request, covered
in §5.11–§5.14. Worth calling out here since it changed two things Part 7 assumed were fixed for the
life of the app: `users.role` went from decorative to actually enforced, and Google OAuth
credentials went from `.env`-only to DB-overridable. Both were backward compatible for the existing
single-admin install with no migration needed — see §5.11 and §5.14 for why.

---

## Planned / proposed (not yet implemented)

- **Chores** — a Chorsee-style chores system (chores with a point/value, per-day assignments,
  completion + approval workflow). The RBAC and family-login prerequisites this originally depended
  on have since shipped (see §5.9–§5.11 below); only the chores data model/UI itself remains
  unimplemented. Full data model, API sketch, and open questions:
  [`reference/chores-and-rbac-spec`](/reference/chores-and-rbac-spec/) (that doc's RBAC section is
  now historical — kept for the data-model reasoning, not as a to-do).

## Out of scope — v1

Do not implement or scaffold:

- Calorie / macro / micronutrient tracking
- Recipe import from URLs or third-party sites
- Multi-household federation or real-time collaboration
- Push notifications (Google Calendar reminders cover this)
- Microsoft OneDrive / Apple iCloud sync (server is the sync)
- Public cloud-hosted version
- Multiple AI providers beyond Gemini (stubs exist, not wired)
- Breakfast / lunch / snack Google Calendar events
- PDF / print export of weekly schedule — the plain `.ics` export added later (§5.5.1) is a static
  per-week calendar download, not a printable/PDF schedule; that remains out of scope
- Social features between FamilyPlate instances
- Any telemetry or analytics
