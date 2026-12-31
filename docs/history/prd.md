# Product requirements document

> The plan Home CMS (then called FamilyPlate) was built from. It is kept for its history and its locked tech stack
> (section 1.3). Much of the rest has changed since: trust the code and the OpenAPI spec over it.

**Version:** 4.0 | **Format:** Claude Code execution units | **Monorepo:** Turborepo + pnpm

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
| Framework      | `expo`                         | SDK 58  |
| Router         | `expo-router`                  | SDK 58  |
| UI             | `@gluestack-ui/themed`         | latest  |
| Styling        | `nativewind`                   | v4      |
| Calendar grid  | `react-native-calendars`       | latest  |
| Animations     | `react-native-reanimated`      | v4      |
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

See [Observability](https://kyletaylored.com/home-cms/self-hosting/observability/) for OpenTelemetry setup recipes (Datadog Agent,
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
[Observability](https://kyletaylored.com/home-cms/self-hosting/observability/) for concrete recipes, and `next.config.mjs`'s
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

## Part 6 — Claude Code agent definitions

Removed. [`AGENTS.md`](../../AGENTS.md) and `.claude/agents/` replaced them.

---

## Part 7 — Phased implementation

Every phase shipped, in this order. The task lists are in this file's Git history; Part 8 says where the result
differs from the plan.

| Phase | Shipped |
| --- | --- |
| 0 | Project scaffolding |
| 1 | Shared package |
| 2 | Server: data layer |
| 3 | Server: authentication |
| 4 | Server: core API |
| 5 | Server: business logic, AI and calendar |
| 6 | Server: web UI |
| 7 | Docker packaging |
| 8 | Mobile: foundation |
| 9 | Mobile: core features |
| 10 | Mobile: Kids Mode |
| 11 | Docs and marketing site |
| 12 | Polish, performance and accessibility |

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

## Planned

See the [roadmap](https://kyletaylored.com/home-cms/contributing/roadmap/). Chores, planned here at first, have shipped:
the [original proposal](chores-and-rbac-spec.md) explains the thinking.

## Out of scope — v1

This was the first version's list. Recipe import from a link and more AI providers have shipped since.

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
