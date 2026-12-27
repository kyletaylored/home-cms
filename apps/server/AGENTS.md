# apps/server

Next.js 16 (React 19) App Router server: web UI + REST API + SQLite/Drizzle data layer.

## Structure

- `src/app/api/**` — REST API route handlers (see the `api` agent)
- `src/app/(setup)`, `src/app/(auth)`, `src/app/(app)` — page route groups
- `src/lib/db/**` — Drizzle schema, client, migrations, seed data (see the `db` agent)
- `src/lib/auth/**` — JWT, password hashing, auth middleware
- `src/lib/api/**` — response envelope helpers, error codes
- `src/lib/planner/`, `src/lib/shopping/`, `src/lib/recipes/`, `src/lib/ai/`, `src/lib/calendar/` — business logic
- `src/components/**` — shared React components (see the `web` agent)
- `openapi/**` — OpenAPI 3.1 spec, generated from the same `@home-cms/shared` Zod schemas the
  routes validate against; the project's authoritative API contract (see root `AGENTS.md` rule 9).
  `openapi/common.ts` has the shared helpers (envelope wrapper, auth security scheme, error
  responses), `openapi/components.ts` auto-registers every shared Zod schema as a named component
  (`Schemas.X`), `openapi/paths/*.ts` hold one `register<Domain>Paths(registry)` function per
  resource group, and `openapi/registry.ts` wires them all together and exports
  `generateOpenApiDocument()`. `pnpm --filter server openapi:generate` writes
  `openapi/openapi.json`/`openapi.yaml` and `apps/mobile/lib/api/schema.ts`; CI checks them with
  `openapi:check` and `openapi:breaking` (acknowledged breaks go in `openapi/breaking-changes.md`); `GET /api/openapi.json` serves that checked-in
  `openapi.json` directly (a static import, compiled into the route's bundle) rather than calling
  `generateOpenApiDocument()` at request time — Next's build-time bundling of that route resolves a
  second, separate `zod` module instance from the one `openapi/common.ts` extends via
  `extendZodWithOpenApi`, so calling the live generator inside that route crashes `next build`
  (`z.ZodType#openapi() is not a function`) even though the exact same generator code runs fine via
  `openapi:generate`'s plain `tsx` execution. This makes `openapi:generate` the only thing that
  actually re-runs the Zod-based generator — regenerate and commit it in the same change as any
  route update, per rule 9 below; the live endpoint will silently keep serving the stale file
  otherwise.

## Rules

- All routes under `/api/` require `Authorization: Bearer {accessToken}` except `/api/auth/*`,
  `/api/health`, `/api/google-auth/*` (OAuth redirects), `/api/uploads/*` (public images), and
  `/api/openapi.json` (the spec itself). `/api/mcp` takes an AI assistant's connection secret instead, and nothing else
  does. What an assistant can do is the list in `src/lib/mcp/tools.ts`: a tool calls the same `src/lib/**/service.ts`
  function as the route, so rules are written once
- Every API response uses the `{ data, error }` envelope
- Server Components by default; `'use client'` only when interactivity requires it
- Import all shared types/constants/schemas from `@home-cms/shared`, never redefine them locally
- Prefer shadcn/ui components (`src/components/ui/`) over hand-rolled markup — look for an existing
  ShadCN Studio component (MCP tools or `npx shadcn@latest view`) before writing new JSX from scratch,
  and install it with the shadcn CLI per `components.json` (see root `AGENTS.md` rule 8 and the `web`
  agent)
- Adding/changing a route means updating its `openapi/paths/*.ts` entry in the same change and
  regenerating (`pnpm --filter server openapi:generate`) — see root `AGENTS.md` rule 9
