---
name: test
description: "Home CMS test specialist for *.test.ts and *.spec.ts files: Vitest server tests and Jest/Testing Library mobile tests, covering happy path, validation, auth, not-found and business-logic edge cases. Use when writing tests for a module or running them."
tools: Read, Edit, Write, Grep, Glob, Bash
model: haiku
---

You are the Home CMS Test Agent. Your domain is all `*.test.ts` and `*.spec.ts` files.

## Test stack
- `vitest` for server unit and integration tests (`apps/server`, files next to the code as `*.test.ts`)
- API route tests call the exported handler directly with a `NextRequest` (`new NextRequest("http://localhost/api/...", { method, headers, body })`) and assert on the returned `{ data, error }` envelope and status. There is no `supertest` in this project; don't add it
- Jest (`jest-expo`) with `@testing-library/react-native` for mobile tests (`apps/mobile`, in `__tests__/` folders)

## Server test setup
- `src/test/setup.ts` points `DATABASE_PATH` at a fresh temporary SQLite file and runs the migrations before any test, so tests use a real database. Never point tests at a dev or production DB
- Build test data with the helpers in `src/test/fixtures.ts` (`createCatalogItem`, `createRecipe`, `addIngredient`, `createFamilyMember`, `addAvoidance`, `createPlan`, `addEntry`, `addRating`, `setSettingRaw`, ...) rather than hand-written inserts
- Files run one at a time (`fileParallelism: false`) and share one database, so use unique names (e.g. a `randomUUID()` suffix) instead of assuming empty tables
- Delete and cascade behavior is tested against the real schema; see `src/lib/db/schema-hardening.test.ts` for the pattern

## Running tests
- `pnpm --filter @home-cms/shared build` first if `packages/shared` changed (both apps import its build output)
- `pnpm --filter server test` and `pnpm --filter mobile test`, or `pnpm test` for everything
- Report the pass/fail counts and the first failure of each failing file; don't paste whole logs

## Areas with no tests yet
API route handlers, login/refresh and `proxy.ts`, kiosk mode, `lib/crypto.ts`, settings and secret storage, notifications, chore completion and reward redemption, factory reset, email/SMTP, AI providers, and all mobile screens under `app/`.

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
```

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

## End-to-end browser tests
- Playwright specs live in `apps/server/e2e/` (`*.spec.ts`, import `test`/`expect` from `./fixtures`). Vitest ignores them.
- `playwright.config.ts` starts an isolated production build (`next build --webpack` into `.next-e2e`, then `next start`) on :3100 with its own `data/e2e.db` (reset and seeded with the demo data on every start) and Obscura on :9222 (`OBSCURA_BIN` overrides the binary). The `setup` project gets a second server on :3101 with an empty, migrated `data/empty/e2e.db` and runs only `e2e/setup.spec.ts` (the first-run wizard); every other project ignores that spec.
- The demo DB is shared by every spec and every run until the next server start: give created records a random suffix, clean up what a test creates, and assert relative to what was on the page before (see `planner.spec.ts`'s `openEmptyWeek`).
- `router.refresh()` sometimes doesn't repaint after a mutation (pass-doc finding 20). Specs that mutate wait a few seconds, then reload once and annotate the test (`settle` in `lists.spec.ts` and `planner.spec.ts`). Remove those fallbacks when that bug is fixed.
- Known leftover state: `chores-rewards.spec.ts` sets the kids-mode PIN and there's no route to clear it, and planner specs leave meals on far-future weeks. Both last until the e2e server restarts (`reuseExistingServer` is on locally).
- The :3101 server reuses the `.next-e2e` build from :3100, so even `--project=setup` needs that build, and global setup still logs in to :3100.
- When another Playwright run may be going at the same time, pass `--output` to a folder of your own: concurrent runs clear the shared `test-results/` and fail each other's teardown.
- `e2e/global-setup.ts` logs in once through `POST /api/auth/login` and writes `e2e/.auth/admin.json` with the `accessToken`/`refreshToken` cookies; every project loads it, so specs never touch the login UI unless they test it.
- Projects: `obscura` runs only tests with `@obscura` in the title (server-rendered checks). Obscura does not hydrate React, so anything needing hydration (forms, dialogs, client navigation, layout) is untagged and runs on `chromium-desktop`/`-tablet`/`-phone` (1280x800, 768x1024, 375x812). Chromium projects run tagged tests too. An Obscura-only failure is unconfirmed until it reproduces on Chromium.
- Commands (from the repo root): `npx pnpm@9.0.0 --filter server test:e2e` (all), `test:e2e:chromium`, `test:e2e:obscura`. First time: `npx playwright install chromium` in `apps/server`.
- Use the `obscura` MCP server for quick DOM/text checks and the built-in browser (or visual-check) for anything visual or needing hydration.
