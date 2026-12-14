# Home CMS — road to 1.0 (TrueNAS deployment)

Review date: 2026-12-13. Last commit on `main`: 2026-07-16 (`38fa7ce`). There are no tags, releases, open
issues or open PRs.

The ordered, session-sized task list that carries this plan out, including automated browser testing, is
[`release-1.0-tasks.md`](release-1.0-tasks.md).

## Where the project stands

**Intent.** Home CMS is a self-hosted alternative to Skylight, Hearth and Cozyla: a shared household
screen plus a companion app, running on our own hardware. The relational family data model is the core,
and each feature is a view on top of it.

**What is built (web, `apps/server`):** meal planner with auto-fill, recipe library, shopping list, AI recipe
generation (Gemini, OpenAI and Anthropic), Kids Mode, family roster with avoidances, chores and rewards,
multi-view calendar with Google Calendar sync and .ics export, tasks and lists, a widget dashboard as the
home page, notifications, kiosk mode, users and RBAC, password reset over SMTP, and optional OTel. The
OpenAPI spec covers every route.

**Mobile (`apps/mobile`, Expo 51):** planner, recipes, shopping, chores, rewards, Kids Mode, and a minimal
settings screen. It lacks dashboard, calendar, tasks and lists, notifications, family management and all
admin settings.

**Code health (checked today):**

| Check | Result |
|---|---|
| `pnpm check-types` (all 4 workspaces) | ✅ pass |
| `pnpm lint` | ✅ pass, 0 warnings |
| `pnpm test` | ✅ server 56 tests, mobile 20 tests |
| `pnpm --filter site build` | ✅ pass (sitemap skipped: no `site` set in `astro.config`) |
| `pnpm --filter server build` | ⚠️ failed locally on Windows in this worktree (Turbopack couldn't resolve pnpm-linked packages). CI on Linux last passed in July. Needs confirming with a real Docker build. Docker Desktop wasn't running. |
| TODO/FIXME markers in code | none |

**Pending TODOs.** There are no TODO markers in code. The "pending" lists in the PRD (161 unchecked boxes,
"Planned: Chores", "AI provider stubs") and the chores spec ("Status: proposed, not implemented") are
**stale**: the features exist. The real remaining work is listed below.

## 1.0 blockers for TrueNAS

These are listed in the order they would bite during a TrueNAS install.

1. **No usable image is published.** `v*` has never been tagged, so `release.yml` has never run. The last
   `docker-dev.yml` run (2026-07-17) **hit GitHub's 6-hour job timeout**. The likely cause is the arm64
   leg building `better-sqlite3` and `next build` under QEMU emulation. The last good dev image (2026-07-12)
   predates the calendar, dashboard and settings work.
   *Fix:* build amd64 on `ubuntu-latest` and arm64 on a native `ubuntu-24.04-arm` runner (or drop arm64 from
   the dev image), add `timeout-minutes: 60`, and confirm the GHCR package is public so TrueNAS can pull
   it without credentials.
2. **Login breaks over plain HTTP.** Auth cookies use `secure: NODE_ENV === "production"`
   (`src/app/(auth)/login/actions.ts:37,44`, `src/proxy.ts:18`, `src/app/kiosk/route.ts:14`). The image
   sets `NODE_ENV=production`, so browsers drop the cookies on `http://192.168.x.x:3000`. You end up in a
   login redirect loop: the TrueNAS guide's own setup doesn't work.
   *Fix:* decide Secure from the request (`x-forwarded-proto` / URL scheme) or from `NEXTAUTH_URL`'s
   scheme, with a `COOKIE_SECURE` override. Add a test for it.
3. **The TrueNAS guide points at an image that doesn't exist.** It says `home-cms/server:latest`, which is
   a local build tag. The published image is `ghcr.io/kyletaylored/home-cms`. The guide also omits
   `NEXTAUTH_URL`, which Google OAuth callbacks and password-reset links need.
4. **Dataset permissions.** The container runs as uid 1001 (`nextjs`). A TrueNAS dataset mounted at
   `/app/data` is owned by root or `apps` (568) by default, so SQLite can't create the DB and the app
   crash-loops.
   *Fix:* document the ownership (chown the dataset to 1001, or run the container as `568:568` and make
   the image tolerate any uid), and test it on the actual box.
5. **The version is hardcoded.** `"1.0.0"` is hardcoded in `api/health/route.ts` and `app/startup.ts`,
   while `apps/server/package.json` says `0.0.1`.
   *Fix:* inject the version at build time (build arg or read from `package.json`) so the health endpoint
   reports the real image version.

## The plan

### Phase 0: make it deployable (1–2 sessions)
- [ ] Fix the cookie `secure` flag (blocker 2), with a test.
- [ ] Fix the Docker CI: native arm64 runner or amd64-only dev image, job timeouts (blocker 1).
- [ ] Inject the version at build time (blocker 5).
- [ ] Run `docker build` locally and confirm the Linux production build passes. This also settles the
      Windows Turbopack failure.
- [ ] Rewrite the TrueNAS guide: GHCR image, `NEXTAUTH_URL`, dataset ownership, a
      Custom App YAML example for TrueNAS 24.10+ (Docker-based apps), and backups (blockers 3–4).
- [ ] Tag `v0.9.0-beta.1`. This exercises `release.yml` end to end before it matters.

### Phase 1: deploy and dogfood (2–4 weeks of real use)
- [ ] Install `v0.9.0-beta.x` on TrueNAS: a dataset for `/app/data`, secrets kept in a password manager,
      and an `ENCRYPTION_KEY` backup. Losing that key makes the stored API keys unreadable.
- [ ] Set up a ZFS periodic snapshot task on the dataset. SQLite runs in WAL mode, so a snapshot is crash-
      consistent. Do one restore test into a scratch container.
- [ ] Decide on access outside the LAN: Tailscale (simplest) or a reverse proxy with TLS. HTTPS is also what
      makes the PWA, the secure cookies and Google OAuth behave.
- [ ] If calendar sync is wanted: create the Google OAuth client with the NAS URL as redirect URI and verify
      sync. The sync engine only runs once the `GCAL_ENABLED` setting is on, so document that step too.
- [ ] SMTP for password reset (or accept "admin resets passwords" for 1.0).
- [ ] Set up the kitchen display: kiosk mode on a tablet or wall screen.
- [ ] Log every bug and papercut as a GitHub issue, labeled `1.0`.

### Phase 2: 1.0 scope (driven by Phase 1 issues)
- [ ] Fix the `1.0`-labeled issues from dogfooding.
- [ ] Add route-level tests for the risky paths that have none today: login, refresh and middleware,
      kiosk, `lib/crypto.ts`, settings and secrets, chore completion and reward redemption, factory reset.
- [ ] Surface Google Calendar sync conflicts and errors in the UI. They are a known gap
      (`openapi/paths/calendar-tasks.ts:33`).
- [x] Decide on the mobile app: web-first 1.0 with a PWA, native app in 1.x (see
      [App strategy](#app-strategy)).
- [ ] Research licensing and monetization, and pick a licence before tagging 1.0 (see
      [Licensing and monetization](#research-task-licensing-and-monetization)). Relicensing is easiest
      now, while there is a single author and no outside contributions.
- [ ] Start the shared data layer: move the API client and data-fetching hooks into a workspace package
      so the web and mobile UIs stay thin (see [App strategy](#app-strategy)).

### Phase 3: release hygiene
- [ ] Clean up the PRD: mark shipped phases, drop the 161 dead checkboxes, move "Planned/Out of scope" into
      a real roadmap page, and mark the chores spec as implemented.
- [ ] Docs site: replace the landing-page screenshot placeholder (`Hero.astro:15`) and update the hero copy,
      which still says "Meal planning for real families", to the family-hub positioning. The sitemap is
      off on purpose (setting `site` turns on Starlight's sitemap, which throws on the custom landing
      page), so leave it unless that gets fixed.
- [ ] Set package versions to `1.0.0`, write a CHANGELOG or rely on generated release notes, and tag
      `v1.0.0`.
- [ ] Repoint TrueNAS from the beta tag to `:1` (major tag), so `latest`-style surprises don't hit the
      family install.

### Phase 4 (1.x): portable server and the Cloudflare deploy
See [Deployment targets](#deployment-targets).
- [ ] Add a database adapter: `better-sqlite3` on Node, D1 on Workers, with the same Drizzle schema.
      `lib/db/client.ts` also sets SQLite pragmas and creates the data folder, which D1 doesn't need.
- [ ] Add a storage adapter for uploads: disk on Node, R2 on Workers. Route `lib/images/uploads.ts` and
      the upload cleanup in `lib/db/factory-reset.ts` through it.
- [ ] Move migrations out of startup-only: keep the startup run for Docker, and add
      `wrangler d1 migrations apply` as a deploy step for Workers.
- [ ] Spike Next 16 on Workers with the OpenNext adapter (`@opennextjs/cloudflare`). Check that the
      token-refresh proxy runs there, and measure the bundle against the Worker size limit.
- [ ] Make OpenTelemetry optional per target. The Node SDK doesn't run on Workers.
- [ ] Add a "Deploy to Cloudflare" button with a `wrangler` config that provisions D1 and R2, and document
      the `ENCRYPTION_KEY` and auth secrets the deploy needs.
- [ ] Run the test suite against both targets in CI.

### Phase 5 (1.x): native app
See [App strategy](#app-strategy).
- [ ] Upgrade Expo SDK 51 → current. That puts mobile on React 19 and removes the mixed-React
      `packageExtensions` workaround.
- [ ] Build the native-only features first: push notifications, home-screen widgets, offline use, camera
      (recipe and receipt capture). These are what the app offers beyond the free web UI.
- [ ] Then work on parity: dashboard, calendar, lists, notifications, family management.
- [ ] Store builds (EAS), store listings, and whatever monetization the licensing research settles on.

### Post-1.0 backlog
- More notification sources (calendar reminders, meal-plan reminders). Push notifications are in Phase 5.
- A design pass per `docs/design-brief.md`.
- Major dependency bumps on the server (better-sqlite3 13, vitest 5, eslint 10, nodemailer 10,
  zod-to-openapi 9).
- Out-of-scope v1 items from the PRD: URL recipe import, nutrition, PDF export.

## Decided: what "1.0" includes for mobile

The mobile app is the farthest behind: it is on Expo 51 (current is 58) and missing about half the web
features. Getting it onto family phones also means building and side-loading it, or going through the
stores. **Recommendation:** ship 1.0 as **web-first**. Use the responsive web UI on phones (add a PWA
manifest so it installs to the home screen) plus the kiosk display. Treat the native app as 1.x work
that starts with the Expo upgrade.

## Product direction

### Deployment targets

Home CMS should run in two places from the same code:

1. **Homelab (Docker).** The primary target and the 1.0 target: TrueNAS, Unraid, a Pi, any Docker host.
   SQLite on a volume, uploads on disk next to it.
2. **Cloudflare Workers, from a "Deploy to Cloudflare" button.** For households without a homelab. It
   still runs in the household's own Cloudflare account, so the "no vendor cloud holding your data"
   promise mostly holds. Say plainly in the docs that the data then lives on Cloudflare.

The server is in good shape for this. Every Drizzle call is already `await`ed and there are no
`db.transaction()` calls, which matters because D1 is async-only and has no interactive transactions.
What blocks it today:

| Area | Docker today | Needed for Workers |
|---|---|---|
| Database | `better-sqlite3` (native module) | D1 through Drizzle's D1 driver |
| Uploads | Disk (`lib/images/uploads.ts`, `lib/db/factory-reset.ts`) | R2 |
| Migrations | Run at startup in `instrumentation.ts` | `wrangler d1 migrations apply` at deploy |
| Token refresh | Node-runtime proxy using `better-sqlite3` | Confirm it runs under OpenNext |
| Telemetry | OTel Node SDK | Off, or a Workers-compatible exporter |
| Plan | Free | Likely the $5/month Workers plan: a Next app usually exceeds the free size limit |

Until Phase 4, new server code should go through `lib/db` and the uploads helpers rather than importing
`better-sqlite3` or `fs` directly, so the adapter work doesn't grow.

### App strategy

**Decision: keep two front ends, and make them share everything below the UI.**

- **Web (Next.js, open source, free):** the full product, including admin, the dashboard and the kiosk
  display. It holds about 10,000 lines of UI across 106 files, against about 2,200 lines across 24 files
  in mobile.
- **Native app (Expo):** the companion app. It earns its place with things only a phone does well: push
  notifications, home-screen widgets, offline use, the camera.

A single React Native codebase (Expo for web, iOS and Android) was considered and rejected for now:

- It means rewriting the web UI, which is most of the UI, in React Native for the browser, and dropping
  the Radix/shadcn components and the browser-only dashboard grid.
- The web is where the product competes on polish (the wall display and the dashboards), and React Native
  on the web is weakest at dense desktop layouts like those.
- If the free web build and the app share one UI, the app has little to offer beyond what is free.

The benefit a single codebase would bring (one place to change a feature) comes more cheaply from a shared
data layer: the API client, data-fetching hooks and caching live in a workspace package, and each UI stays
a thin layer over it. Revisit the single-codebase question if mobile becomes the main surface.

### Research task: licensing and monetization

**Goal:** the app stays free and useful for anyone who self-hosts, and there are a few honest ways to earn
money from it. Pick the licence before tagging 1.0. Changing it later needs every contributor's agreement,
and today there is one author.

**Licence questions to answer**
- [ ] Should the server and web stay MIT, or move to a licence that stops someone from selling a hosted
      copy without giving back? Compare MIT and Apache-2.0 (permissive), AGPL-3.0 (copyleft that covers
      network use) and source-available licences that become open after a delay (FSL, BSL).
- [ ] Should the native app live in the same repo under the same licence? Under MIT anyone can build it
      and publish it to the stores. Options: the same open licence plus a trademark policy on the name and
      icon, a different licence for `apps/mobile`, or a separate repo.
- [ ] Do copyleft licences work with the App Store and Google Play? This matters only if someone other
      than the copyright holder publishes the build, but check it.
- [ ] Contributor terms: a CLA, or DCO sign-off. A CLA keeps the option to dual-license or relicense later.
- [ ] A trademark policy for the name and logo, whatever the code licence.
- [ ] Have a lawyer check the final choice. This list is a starting point, not legal advice.

**Monetization angles to evaluate.** None of these should take away from the free, self-hosted product.

| Angle | How it works | Notes |
|---|---|---|
| Paid native app or in-app "Plus" unlock | The app is free to install; native-only features (widgets, offline, advanced notifications) unlock with a one-off purchase or subscription | Store rules require in-app purchase for unlocking digital features |
| Push notification relay | A store-published app's pushes have to go through the publisher's Apple and Google credentials, so self-hosted servers need a relay. Free with limits, paid above them | Needed anyway once the app has push, so it's a natural subscription |
| Remote access without setup | A paid relay or tunnel so the app reaches a home server without Tailscale or port forwarding | The model behind Home Assistant's Nabu Casa |
| Managed AI | Bring your own key stays free; a paid plan includes AI recipe and meal-plan credits | Needs usage metering and cost controls |
| Hosted plan | A fully managed instance for households that don't want to run anything | The biggest support burden, and it competes with the free Cloudflare deploy |
| Hardware bundle | A ready-to-use wall display or tablet with Home CMS preinstalled | Competes head-on with Skylight and Hearth; inventory and support cost |
| Sponsorship | GitHub Sponsors or Open Collective, with sponsor perks such as early builds | Low effort, low income; works alongside the others |

**Output:** a short decision note in `docs/` with the licence choice, which angles to pursue first, and what
each needs in the codebase (for example, feature flags for "Plus" features or a relay endpoint).
