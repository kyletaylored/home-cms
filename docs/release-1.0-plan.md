# Home CMS — road to 1.0 (TrueNAS deployment)

Review date: 2026-12-13. Last commit on `main`: 2026-07-16 (`38fa7ce`). There are no tags, releases, open
issues or open PRs.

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
- [ ] Decide on the mobile app (see the decision below).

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

### Post-1.0 backlog
- Mobile parity: dashboard, calendar, lists, notifications, family management.
- Expo SDK 51 → current. It is 7 majors behind and will block store or dev-client builds.
- More notification sources (calendar reminders, meal-plan reminders) and push notifications.
- A design pass per `docs/design-brief.md`.
- Major dependency bumps on the server (better-sqlite3 13, vitest 5, eslint 10, nodemailer 10,
  zod-to-openapi 9).
- Out-of-scope v1 items from the PRD: URL recipe import, nutrition, PDF export.

## Decision needed: what "1.0" includes for mobile

The mobile app is the farthest behind: it is on Expo 51 (current is 58) and missing about half the web
features. Getting it onto family phones also means building and side-loading it, or going through the
stores. **Recommendation:** ship 1.0 as **web-first**. Use the responsive web UI on phones (add a PWA
manifest so it installs to the home screen) plus the kiosk display. Treat the native app as 1.x work
that starts with the Expo upgrade.
