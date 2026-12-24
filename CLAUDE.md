# Home CMS — Claude Code Context

## What this project is

An open-source, self-hosted alternative to family hub/display products like Skylight Calendar,
Cozyla, and Hearth — the same "shared household screen + companion app" experience, but running on
hardware you own instead of a subscription cloud service. Think of it as a **family-focused CMS**:
the durable value is the household's structured, relational data (who's in the family, what they
can/can't eat, who created what, who's assigned to what, who's allowed to do what), and every
feature — meal planning today; calendar, chores, budgeting, and a shared-display view tomorrow — is
a view/workflow layered on top of that shared data model. User experience and design are a
first-class concern here, not an afterthought bolted onto the data layer: the products this competes
with (see `apps/site/src/content/docs/reference/prd.md`'s framing, and e.g.
https://hearthdisplay.com/pages/features, https://myskylight.com/calendar for reference points) win
on polish and at-a-glance clarity, not feature count. Monorepo with four apps:

- `apps/server` — Next.js 16 (React 19), SQLite/Drizzle, shadcn/ui, Tailwind 4, REST API
- `apps/mobile` — Expo SDK 51 React Native, NativeWind v4, React 18 — intentionally NOT on the
  server's React 19, connects to server API
- `apps/site` — Astro 7 + Starlight, marketing landing page + docs
- `packages/shared` — Zod schemas, TypeScript types, constants (used by server + mobile)

## Data architecture is a first-class design concern

`apps/server/src/lib/db/DATA_MODEL.md` is the authoritative map of every table's purpose and its
relationships to every other table — read it before adding a table or column, and update it in the
same change when you do.

Before implementing a new feature, work out its data model and relationships explicitly — don't
let schema design fall out of the UI as an afterthought:

- Identify what's genuinely first-class (gets its own table/id, gets referenced by other things)
  versus what's just an attribute of something else.
- Decide attribution up front: does this belong to a `user` (login/auth identity) or a
  `family_member` (household-roster identity)? See the `users` vs `family_members` note below —
  almost everything should attribute to `family_members.id`, not `users.id`.
- Trace cascade/deletion behavior for every new foreign key (`onDelete: "cascade" | "set null"`) and
  actually verify it, not just declare it in `schema.ts` — this codebase has been bitten once by a
  column added via `ALTER TABLE` silently losing its `ON DELETE` action (a SQLite limitation); when
  in doubt, test the delete path against a disposable row before considering a feature done.
- Prefer extending/relating existing tables over introducing a parallel concept that duplicates one
  that already exists (e.g. don't invent a second "who did this" field when `family_members.id`
  attribution already exists).
- If a new feature's data model doesn't fit cleanly into the existing relational shape, that's a
  signal to pause and redesign, not to bolt on a workaround.

## Non-negotiable rules

1. Never deviate from the locked tech stack in the PRD
2. Always import types and constants from `@home-cms/shared`
3. All API responses use the `{ data, error }` envelope from `lib/api/response.ts`
4. All user input validated with Zod before touching the database
5. API keys and tokens NEVER logged, never included in API responses
6. Every new DB column requires a Drizzle migration — never mutate schema.ts without running `drizzle-kit generate`
7. `packages/shared` has zero platform-specific imports
8. For `apps/server` UI work, prefer shadcn/ui and ShadCN Studio components over hand-rolled
   markup. `apps/server/components.json` configures the shadcn CLI with the ShadCN Studio Pro
   registries (`@ss-components`, `@ss-blocks`, `@ss-pages`, `@ss-illustrations`, `@ss-themes`):
   find a component with the ShadCN Studio MCP tools or `npx shadcn@latest view`, then install it
   from `apps/server` with `npx shadcn@latest add @ss-components/<name>`. The registries read
   `EMAIL` and `LICENSE_KEY` from the environment (`apps/server/.env`, gitignored) — never hardcode,
   print or commit them. Run every `add` with `--dry-run` first and never pass `--overwrite` for a
   file that already exists in `src/components/ui/`: those primitives are hand-built and carry the
   design tokens. Don't install `@ss-themes` items unless asked (they rewrite the theme variables in
   `globals.css`), and replace remote stock images (Unsplash) in fetched blocks with local assets —
   don't add remote image hosts to `next.config.mjs`. The `web` agent has the full workflow
9. **The OpenAPI spec (`apps/server/openapi/`) is the authoritative source of truth for the REST
   API — both directions:**
   - **Reading**: before writing code that calls an existing endpoint (mobile client, integration,
     agent, etc.), consult `apps/server/openapi/openapi.json` (or run
     `pnpm --filter server openapi:generate` to regenerate it from the current registry if it looks
     stale) for the real request/response shape rather than reading the route handler or guessing —
     the spec is generated straight from the same `@home-cms/shared` Zod schemas the route uses, so
     it won't drift from validation behavior.
   - **Writing**: creating or changing a route under `apps/server/src/app/api/**` is not done until
     its corresponding `apps/server/openapi/paths/*.ts` file is added/updated to match — same method,
     path, params, request body schema, and every response status the handler can actually return
     (including error codes/status from `lib/api/errors.ts`). Run
     `pnpm --filter server openapi:generate` afterward and commit the regenerated
     `openapi.json`/`openapi.yaml` alongside the route change. A route change without a matching spec
     update is an incomplete PR, not a follow-up.
   - **Contract with mobile**: an installed app can be older or newer than the server, so change the spec
     first, then the handler, then the callers, and keep changes additive: new paths, optional request
     fields, new response fields. `openapi:generate` also writes the types `apps/mobile` calls the API
     with (`lib/api/schema.ts`; commit it too).
     - **Removing something**: mark it `deprecated: true` with an `x-sunset` date (`YYYY-MM-DD`) in one
       PR, move the callers off it, and remove it in a later PR once the date has passed.
     - **Breaking it anyway**: add the line the failing check prints, with a reason, to
       `apps/server/openapi/breaking-changes.md` in the same PR, and say so in the PR body.
     - **CI** ("API contract" job) runs `openapi:check` (generated files are current; every route has an
       operation and the reverse) and `openapi:breaking` (oasdiff against the base branch).
     - Not decided yet: which server versions a mobile build supports, and so the minimum sunset notice
       ([issue 87](https://github.com/kyletaylored/home-cms/issues/87)). Ask Kyle; don't assume one.
10. **[`DESIGN.md`](DESIGN.md) is the design system for web and mobile** — read it before adding or
    changing a screen, and check new UI against the design system page on the docs site (`apps/site`, `/design/`), which renders
    the app's real components. Tokens
    (colours, member colours, radius, spacing, motion, type) come from `@home-cms/shared`
    (`packages/shared/src/design.ts`); never hardcode a colour or invent a new one. Colour means a
    person (`<MemberDot>`), the leaf green is the only accent, and `apps/server` lint rejects the
    removed slop patterns (wide-tracked uppercase labels, coloured edge bars, Tailwind palette
    colours, bold weights, `transition-all`). A pattern used on two or more screens becomes a
    component and gets a specimen in `apps/site/src/components/styleguide/` in the same change.

## Commands to run things

Node and pnpm come from fnm and aren't on PATH in a fresh shell, and `npx` isn't on PATH either.
Load them first in the same command, rather than searching for the binaries:

- Bash: `eval "$(fnm env --shell bash)"; pnpm …`
- PowerShell: `fnm env --shell powershell | Out-String | Invoke-Expression; pnpm …`

Run the Playwright scripts (`e2e`, `e2e:screens`, `e2e:record`) from Bash: PowerShell doesn't see
the installed browsers.

Every check runs in the foreground with its own time limit (`timeout 300 pnpm …`). Run one check per
command, so a hung one is easy to spot, and never write a command that reads stdin (a bare `cat`,
`cat >> /dev/null`). If a command is moved to the background, stop it with `TaskStop` before you hand
back or finish. An agent must not hand back while a command of its own is still running.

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

## Architecture notes for future changes

- **`users` vs `family_members`**: `users` is login/auth only (username, password hash, role). `family_members`
  is the household roster (name, icon, avatar color, avoidances) and is the first-class object other
  features (recipe/rating authorship, future chores) attribute to. A `family_members` row optionally
  links to a `users` row via `userId` — every `users` row has exactly one matching `family_members`
  row (enforced by the setup wizard + the idempotent startup backfill in `lib/db/backfill.ts`), but
  most `family_members` rows (kids) have no login. When attributing "who did X," reference
  `family_members.id`, never `users.id` directly.
- **Encrypted API keys**: third-party keys (Gemini, Pexels) are stored AES-256-GCM-encrypted in the
  `settings` table using the shared helpers in `apps/server/src/lib/crypto.ts`
  (`encryptSecret`/`decryptSecret`). Add a new key type by adding two `SETTING_KEYS` entries and a
  thin `store*Key`/`retrieve*Key` wrapper — don't reimplement the cipher.
- **Recipe/user-generated file uploads**: stored on disk next to the SQLite file
  (`{dirname(DATABASE_PATH)}/uploads/...`), not in `public/`, so they persist inside the same Docker
  volume as the database. Served back through a purpose-built API route with a resolved-path check
  against the uploads directory (see `apps/server/src/lib/images/uploads.ts`), not Next's static
  file serving.
- **OpenTelemetry**: optional, env-var-only (`OTEL_ENABLED`, `OTEL_EXPORTER_OTLP_*`), no
  vendor-specific code — works against Datadog Agent, a local Collector, or Prometheus (via the
  Collector's remote-write exporter) unmodified. Bootstrap lives in
  `apps/server/src/lib/telemetry/otel.ts`, started from `instrumentation.ts` before anything else so
  auto-instrumentation can patch modules before they're imported. Any new OTel instrumentation
  package must be added to `next.config.mjs`'s `serverComponentsExternalPackages` or webpack will
  try to bundle its optional peer dependencies and warn at build time.
- **Dual Google OAuth**: "Sign in with Google" (`google-login` provider) and calendar linking
  (`google-calendar` provider) are separate NextAuth providers in
  `apps/server/src/lib/auth/next-auth.ts`, sharing one OAuth client but different scopes — never
  merge the underlying flows/scopes, since login must never grant Calendar scope by default and
  Calendar-linking must not require re-authenticating login. Login only succeeds for a Google email
  that already matches an existing `users.email`; it never self-registers a new account. The UI
  button for the `google-calendar` flow reads "Connect with Google," not "Connect Google
  Calendar" — Calendar access is just a scope/permission on the Google account, not a separate
  product in the user's mental model, even though the code keeps it a distinct provider.
- **Profile avatars**: `users.avatarUrl` (nullable) holds a custom upload; when null, the UI falls
  back to Gravatar computed from the user's email, then initials. `lib/avatar.ts` (Gravatar hashing,
  uses `node:crypto`) is server-only — import it from Server Components/API routes and pass the
  resolved URL down as a prop; `lib/avatar-shared.ts` (`initials()`, no node imports) is what
  Client Components use instead. Never import `lib/avatar.ts` from a `"use client"` file — node:crypto
  isn't bundleable for the browser. `components/user-avatar.tsx` takes an already-resolved `src`,
  it doesn't compute Gravatar itself.
- **Session longevity**: `apps/server/src/middleware.ts` (Node runtime — refresh needs
  `better-sqlite3`, not Edge-compatible) silently refreshes an expired access token from a still-valid
  refresh token before a page ever redirects to `/login`. `lib/auth/jwt.ts`'s
  `refreshTokenExpiry(rememberMe)` controls how long that refresh token lasts (`JWT_REMEMBER_EXPIRY`
  checked, `JWT_REFRESH_EXPIRY` unchecked); `rotateRefreshToken()` preserves the original session
  length across rotations so "Remember me" doesn't quietly decay. Don't shorten `JWT_ACCESS_EXPIRY`
  as a way to force more frequent re-auth — since middleware refreshes it silently, that only adds
  DB writes, not security; use refresh-token revocation (delete the `refresh_tokens` row) for that.
- **Mixed React majors across workspaces + pnpm hoisting**: `apps/server` is on React 19,
  `apps/mobile` on React 18, sharing one pnpm store. Next's own internal type resolution (its
  bundled styled-jsx types) doesn't declare a direct dependency on `@types/react`, so when it
  can't find one in its own dependency subtree, pnpm's hoisting can hand it whichever workspace's
  copy happens to occupy the shared slot — silently producing bogus "cannot be used as a JSX
  component" errors if it's mobile's React 18 types. Fixed via `packageExtensions` in the root
  `package.json`'s `"pnpm"` field, injecting `@types/react`/`@types/react-dom` as an explicit
  dependency of `next` itself (version-ranged, so it survives Next patch/minor bumps) — scoped to
  that one package, so it doesn't touch mobile's resolution. If a similar "works locally, breaks
  in a clean install" React-types error resurfaces, check this mechanism actually ran (`grep
  packageExtensionsChecksum pnpm-lock.yaml`) before assuming something else broke — and note the
  Dockerfile pins pnpm via corepack (`packageManager` field) specifically because a newer pnpm
  major silently stops reading this setting from `package.json` (moved to `pnpm-workspace.yaml`).

## Available specialist agents

Subagents defined in `.claude/agents/`. Each one runs in its own context and returns a report. Start
one with the Agent tool using the name below.

| Agent | Model | Tools | Domain |
| --- | --- | --- | --- |
| `db` | Sonnet | Read, Edit, Write, Grep, Glob, Bash | Schema, migrations, foreign keys, matching shared Zod schemas |
| `api` | Sonnet | Read, Edit, Write, Grep, Glob, Bash | REST route handlers, validation, the OpenAPI spec |
| `web` | Sonnet | Read, Edit, Write, Grep, Glob, Bash | Next.js web UI, shadcn/ui and ShadCN Studio components (shadcn CLI) |
| `mobile` | Sonnet | Read, Edit, Write, Grep, Glob | Expo/React Native screens, NativeWind |
| `docs` | Sonnet | Read, Edit, Write, Grep, Glob | Astro/Starlight site content and structure |
| `seed` | Haiku | Read, Edit, Write, Grep, Glob | Seed data: ingredient catalog, example recipes |
| `test` | Haiku | Read, Edit, Write, Grep, Glob, Bash | Unit, integration and component tests |
| `review` | Opus | Read, Grep, Glob, Bash | Read-only security, performance and type-safety review |

## When to invoke agents

- Starting a new feature that touches the DB → `db` first
- Implementing or changing an API route → `api`
- Adding or changing a web UI screen → `web`
- Adding or changing a mobile screen → `mobile`
- Adding or fixing seed data → `seed`
- Writing or running tests → `test`
- Writing or updating docs or site content → `docs`
- Before committing → `review`. **In this repo, `review` replaces the shared `reviewer` agent**: use
  it for every pre-commit review, and don't also run `reviewer`.
- Running checks (type check, lint, tests, builds) still goes to the shared `verifier`. Broad searches
  still go to `Explore`. No project agent covers either job.

## Tracking progress and showing the work

Kyle follows the work on GitHub and in the session, not by reading transcripts. Every task leaves a
visible trail.

**GitHub is where progress is tracked**
- **The board:** the GitHub Project **"Home CMS roadmap"** (owner `kyletaylored`) holds every piece of
  planned work. Its `Status` field is `Todo`, `In progress`, `In review`, `Waiting on Kyle` or `Done`,
  and its `Phase` field names the phase (`0`, `A` to `F`, or `After 1.0`).
- **Issues:** each task in `docs/release-1.0-tasks.md` has an issue. Its title starts with the task id
  ("B6: Make the GHCR package public…"). Each phase has a tracking issue that lists its tasks as
  sub-issues. Labels:
  - `phase:0`, `phase:a` … `phase:f` for the phase
  - `needs-kyle` for 👤 tasks
  - `1.0` for bugs and papercuts found in dogfooding

  New work found along the way (a bug, a follow-up, a review finding left for later) gets its own issue
  on the board; it isn't just mentioned in chat.
- **Keep the board current:**
  - Starting a task: set it to `In progress`.
  - Opening its PR (usually the phase PR): set it to `In review`.
  - Blocked on a 👤 step or a decision: set it to `Waiting on Kyle`, and comment on the issue saying exactly
    what is needed.
  - Every PR body says `Closes #<n>` for each task it finishes, so merging moves those issues to `Done`.
- **The tasks doc and the issues agree:** each task row in `docs/release-1.0-tasks.md` links its issue.
  The ✅ in the doc and the closed issue land in the same PR.
- **Status comments:** when a session ends its work on a phase, it comments on that phase's tracking
  issue with what was finished (with PR links), what is in progress, what waits on Kyle, and what comes
  next.

**Show, don't just tell**
- **Screenshots:** a task that changes a screen ends with screenshots of the screens it touched at
  1280×800, 768×1024 and 375×812. Take them with `visual-check` against the demo server, and show
  before and after when the change alters an existing screen.
  - Send them to Kyle in the session with `SendUserFile`, where the session has it. Otherwise give
    their full file paths.
  - Embed them in the PR body with `gh pr create --attach` or `gh pr edit --attach` (images and video,
    10 MB per image, up to 50 files per command). Write `![<what it shows>](./<file>.png)` in the body
    file and pass the same path to `--attach`: gh uploads it and rewrites the reference to the GitHub
    URL. Unreferenced attachments are appended to the end. Put alt text after `#`
    (`--attach './shot.png#Planner at 375px'`). `gh issue comment` and `gh pr comment` take `--attach`
    too. Also link the e2e run's Playwright report artifact for the CI screenshots and traces.
  - Don't commit screenshots to the repository, except as docs-site assets that are meant to be there.
- **Demos:** a new user journey or flow gets a short demo: a Playwright video or trace of the journey,
  recorded with `pnpm --filter server e2e:record e2e/<spec>.spec.ts` (Chromium at 1280×800, slowed down, against
  the e2e server). The videos land in `apps/server/e2e-recordings/<test>/video*.webm` (gitignored; the next
  recording replaces them). Send them the same way as screenshots and link them from the PR.
- **Status in the session:** at each milestone (task started, PR opened, CI result, blocked), send a
  one-to-three-line status message. If Kyle has to ask "where are we", the status is overdue.
- **PR bodies:** a PR body has:
  - what changed
  - the issues it closes
  - how it was checked (the verifier results, the e2e run)
  - the screenshots or demo for UI work
  - anything left open, linked as an issue
