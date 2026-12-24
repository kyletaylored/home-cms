---
title: "Evaluation: adopting a CMS framework (Payload CMS)"
description: Whether to build FamilyPlate's data/API layer on Payload CMS instead of hand-rolled Drizzle + REST routes — desk research, a spike, and its results.
---

**Status: spiked, not adopted.** The desk-research recommendation below (spike before deciding) was
carried out in an isolated worktree against a copy of the dev database. The spike's actual findings
are in "What the spike found" and reverse the headline conclusion of the desk research: the
"incremental, non-destructive adoption" premise that made Payload the standout candidate does not
hold up in practice. Current recommendation: **do not adopt Payload**, at least not as an incremental
migration — see the verdict at the bottom.

## The question

Now that FamilyPlate is being framed as a family-focused CMS (see `AGENTS.md`'s "Data architecture is
a first-class design concern" section), and given the app hasn't shipped to real users yet — so the
switching cost of a foundational change is as low as it will ever be — is it worth building the data/
API layer on top of an existing framework instead of continuing to hand-roll it? The ask was
specifically for something with solid auth (including Google), structured/relational data with a real
API for programmatic access (the mobile app), and extensibility via plugins.

## Candidates considered

| | Payload CMS 3 | Directus | Strapi |
|---|---|---|---|
| Architecture | Installs *into* an existing Next.js app — same process, same repo | Separate service; wraps an existing SQL database via introspection | Separate service; own data layer |
| Data layer | Drizzle ORM under the hood (Postgres, SQLite via libSQL, MongoDB) | Database-agnostic, works against your existing schema as-is | Its own ORM, not Drizzle |
| API | Auto-generates REST + GraphQL from your collection config | Auto-generates REST + GraphQL from DB introspection | REST + GraphQL |
| Access control | Function-based, per-collection **and per-field** — more granular than route-level checks | Built-in role/permission system | Role-based, plugin-extensible |
| Auth | Email/password per-collection out of the box; Google OAuth needs a custom strategy or a community plugin (`payload-authjs` exists); philosophy is explicitly "trust an external identity provider, resolve to a user record" | Has SSO/OAuth extensions | Plugin-based auth providers |
| Plugins | Real plugin system: take a config, return an enhanced config, with hooks/custom endpoints/admin UI slots | Extension system (endpoints, hooks, modules) | Most mature plugin ecosystem of the three |
| Admin UI | Free, auto-generated from your collection schema | Free, auto-generated from your DB schema | Free, auto-generated |

**Why Payload is the standout for this specific codebase, not Directus/Strapi:** both alternatives run
as a *separate* service from the Next.js app — meaning either the entire custom Next.js frontend
(planner, recipes, shopping list, kids mode) gets rebuilt against their API, or you end up running two
backends side by side indefinitely. Payload is the only one of the three designed to install directly
into an existing Next.js app and be adopted incrementally, collection by collection — the lowest
switching cost by a wide margin, and the only option where "spike it without committing" is realistic.

## What Payload would genuinely improve

- **Access control** — Payload's function-based, per-collection-and-per-field access control is more
  granular than the current pattern (`requireRole()` called once per route handler). The three-tier
  RBAC just built (admin / family manager / household member) maps onto Payload access-control
  functions directly, and would extend to field-level restrictions we don't have today (e.g. a
  household member seeing a recipe's ratings but not editing its ingredients) without new plumbing.
- **API maintenance** — the ~40 hand-written `route.ts` files under `apps/server/src/app/api/` mostly
  do the same shape of work (auth check → validate → query → serialize). Payload would auto-generate
  the equivalent CRUD surface from collection config, leaving only genuinely custom business logic
  (autofill, shopping-list aggregation, calendar sync, iCal export, recipe JSON-LD, factory reset) as
  hand-written custom endpoints/hooks — a real reduction in what has to be maintained by hand as the
  data model grows (chores, budgeting, whatever comes next).
- **Extensibility** — a real plugin system (config-in, config-out, with hooks and custom endpoints)
  is a better foundation for "features not readily available" than continuing to hand-roll every new
  feature's route/page/schema trio from scratch.
- **Migration path exists for existing Drizzle schemas** — Payload's docs explicitly document
  bringing an existing Drizzle-introspected schema in via a `beforeSchemaInit` hook, specifically to
  avoid Payload dropping/recreating your database. This isn't a from-scratch data-model rewrite.

## What it would genuinely cost

- **Every collection needs re-expression** in Payload's config DSL — not a rewrite of the relationships
  themselves (those stay the same), but a new abstraction layer on top of what's already a considered
  schema.
- **Every custom business-logic route stays custom work** — autofill, shopping aggregation, calendar
  sync, iCal export, recipe structured data, factory reset, avatar/Gravatar resolution, RUM/OTel
  settings — none of that logic disappears; it moves into Payload hooks/custom endpoints, which is a
  real porting effort, not a deletion.
- **Auth stays bespoke, just re-wired** — Payload's own stated philosophy is that it shouldn't own the
  auth ceremony; the existing dual Google OAuth setup (`lib/auth/next-auth.ts` — separate `google-login`
  and `google-calendar` providers, deliberately not merged) would likely stay as-is, with Payload's
  custom-auth-strategy hook just consuming its output. That's the *right* architecture, but it means
  the OAuth code isn't replaced or simplified by this move, just relocated.
- **Mobile API shape changes** — Payload's auto-generated REST responses don't match this app's
  `{ data, error }` envelope (`lib/api/response.ts`), which the mobile app's client is built around.
  Either the mobile app's API client gets rewritten, or a thin translation layer wraps Payload
  responses into the existing envelope — a real decision either way, not a free upgrade.
- **New abstraction to learn** — Payload's config/collection/hook DSL is a genuinely new thing to
  know on top of Drizzle/Next.js, for whoever works on this codebase (Claude Code included).
- **SQLite is the officially-supported but less-traveled adapter** — Payload's Postgres adapter gets
  more real-world usage than its SQLite/libSQL one; nothing found suggests it's unstable (the only
  documented gap is the Point/geo field type, irrelevant here), but it's worth naming as the
  less-proven path, given FamilyPlate's zero-ops self-hosting story is committed to SQLite.

## What the spike found

Carried out in an isolated git worktree, against a throwaway copy of the dev database — no changes
to the real app. Payload 3.85.2, one collection (`family_members`), all five items from the original
spike plan.

**1. Schema bring-up — the incremental-adoption premise fails.** `beforeSchemaInit` doesn't do what
the desk research implied: it only lets you add extra columns/indices to a table Payload *itself*
generates from field config — it can't accept an existing, foreign table definition wholesale.
The actual candidate mechanism, Payload's dev-mode schema `push`, does correctly recognize a
same-named table as the same table when the collection slug matches (no drop/recreate) — but it also
throws an interactive "table created or renamed from another table?" prompt for **every other
unrelated table in the database** that Payload's config doesn't know about (recipes, meal_plans,
etc.), because it can't tell "unrelated pre-existing table" apart from "renamed collection." Answering
that prompt wrong on a real install could rename or drop something unrelated. Payload's non-interactive
`migrate` mode is worse for this purpose: it has no live-DB introspection at all and generates a
plain `CREATE TABLE`, which fails outright (`table already exists`) against a database that already
has the table. **There is no clean, safe, incremental way to bring Payload in over an existing schema
today** — this was the single most important thing the spike was run to test, and it's the one that
didn't hold up.

**2. RBAC access control — genuinely clean.** Translated directly, no fighting the framework:

```js
access: {
  read:   ({ req }) => Boolean(req.user),
  create: ({ req }) => Boolean(req.user) && ["admin", "family_manager"].includes(req.user.role),
  update: ({ req }) => Boolean(req.user) && ["admin", "family_manager"].includes(req.user.role),
  delete: ({ req }) => Boolean(req.user) && req.user.role === "admin",
}
```

Verified over real HTTP: unauthenticated → `403`; authenticated `household_member` → read succeeds,
write denied; authenticated `admin` → write succeeds. As clean as `hasRole()`/`requireRole()`.

**3. Custom auth strategy — the smoothest part of the whole spike.** A `collections.users.auth.strategies`
entry that parses the existing `accessToken` cookie/Bearer header and verifies it the same way
`verifyAccessToken()` does (via `jose`), returning a resolved Payload user. `disableLocalStrategy: true`
cleanly removes Payload's own login. Confirms the desk research's "Payload shouldn't own the auth
ceremony, just trust an external one" pattern works exactly as advertised.

**4. REST response shape — real translation work, not a drop-in shim.** Payload returns three
different shapes for three operations: a list is
`{ docs, hasNextPage, hasPrevPage, limit, page, totalDocs, totalPages, ... }`, a single document is
the bare object with no wrapper, and a create response is `{ doc, message }`; errors are
`{ errors: [{ message }] }`. Matching `{ data, error }` needs per-verb re-shaping logic, not a
one-size passthrough — doable, but a real piece of code to write and maintain, not a free
compatibility layer.

**5. Other real friction found:**
- Getting Payload running at all required bumping the spike's `apps/server` from Next 14/React 18 to
  Next 16/React 19 first (a peer-dependency requirement) — **not a real cost for FamilyPlate itself**,
  since the actual codebase already completed that upgrade in an earlier session; this was purely an
  artifact of the spike's worktree being branched from an older point, not a live finding.
- `package.json` needed `"type": "module"` added, or Payload's CLI crashes loading
  `@payloadcms/richtext-lexical` (`ERR_REQUIRE_ASYNC_MODULE`).
- Payload's SQLite adapter and this app's own boot-time `runStartup()` (migrations + seeding) both
  try to own the same physical SQLite file's schema lifecycle — they are mutually destructive on
  startup (`table already exists`) unless one side is disabled. This is a structural conflict, not a
  config tweak.
- Incidentally surfaced a real, pre-existing, unrelated bug worth fixing regardless of any CMS
  decision: `next.config.mjs`'s `experimental.serverComponentsExternalPackages` is the pre-Next-15
  key name — Next 16 wants the top-level `serverExternalPackages` field (already correctly used
  elsewhere per this session's own history; this one usage appears to be stale).

## Verdict

**Do not adopt Payload as an incremental migration.** The two integration points this project cared
most about (RBAC, auth trust) work exactly as hoped — that part of the original evaluation holds up.
But the property that made Payload the standout candidate over Directus/Strapi in the first place —
"the only one that lets you adopt incrementally, collection by collection, without a big-bang
rewrite" — turned out not to be true once actually tested against a real multi-table schema. What
remains is a full rewrite-and-cutover proposition (re-express every collection, accept or work around
Payload's own relationship-column naming, resolve the dual-schema-ownership conflict, and build a
real per-verb REST translation layer) — a much bigger decision than "spike it first," and not one to
make based on this evaluation alone. If this gets revisited later, it should be framed and scoped as
"should we rewrite the data/API layer onto Payload," not "should we incrementally adopt it."
