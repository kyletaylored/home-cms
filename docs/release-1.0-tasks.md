# Home CMS 1.0: task list

The working list for getting to 1.0. [`release-1.0-plan.md`](release-1.0-plan.md) explains the why: the
review, the TrueNAS blockers and the product direction. This file is the what and in which order, written
so that a fresh Claude Code session can pick it up and work through it.

## Goal

> **Ship Home CMS v1.0.0: a tagged image on GHCR that installs and logs in on TrueNAS over plain HTTP,
> with every main screen covered by automated browser tests that run in CI.**

Done means:
- `v1.0.0` is tagged, `release.yml` published the image, and the family install runs it.
- `pnpm check-types`, `pnpm lint`, `pnpm test` and the Playwright suite pass in CI on `main`.
- Every route in the [browser checklist](#browser-checklist) loads with no console errors at desktop,
  tablet (kiosk) and phone sizes.
- The licence decision is made and recorded.

## How each session works

**Kickoff prompt for a new session:**

> Read `docs/release-1.0-tasks.md` and `AGENTS.md`. Work on the first phase whose exit criteria aren't
> met yet. Take its tasks in order, one branch and one PR per phase. Tick each task's box in this file in
> the same PR that completes it, and close its issue from that PR. Keep the "Home CMS roadmap" GitHub
> Project current and send Kyle screenshots, demos and status as you go (`AGENTS.md`, "Tracking progress
> and showing the work"). Stop and ask before anything marked 👤.

**Rules for every task**
- **Agents:** the Owner column names the project agent from `.claude/agents/` (see `AGENTS.md`). Checks go
  to `verifier`, broad searches to `Explore`, and browser passes to `visual-check`.
- **Definition of done:** the code is changed, tests are added or updated, `verifier` is green
  (check-types, lint, unit tests, and e2e once Phase A lands), and the `review` agent has run before the
  commit. Route changes include the OpenAPI update (`AGENTS.md` rule 9).
- **Browser checks:** a task that changes a screen ends with a `visual-check` pass on that screen against
  the demo server, at the three viewports.
- **👤 marks tasks that need Kyle:** the TrueNAS box, Google Cloud console, secrets, tagging a release,
  or a decision. Claude prepares everything around them and asks.
- **Tracking:** every task has a GitHub issue on the "Home CMS roadmap" Project. Move it through the
  board as the work moves: `In progress`, then `In review`, then `Done`, or `Waiting on Kyle` when a 👤
  step blocks it. Close the issue from the PR with `Closes #<n>`. Bugs and follow-ups found along the
  way become issues; they aren't left in chat.
- **Evidence:** UI tasks end with screenshots at the three viewports, sent to Kyle (with `SendUserFile`, or as file paths) and
  linked from the PR through the e2e report artifact. New journeys also get a short Playwright video or trace
  demo. A task isn't done
  until Kyle can see it working without opening a terminal.
- **Status:** send a short status message at each milestone (task started, PR opened, CI result,
  blocked). When a session finishes its work on a phase, it comments on the phase's tracking issue.
- **Parallel work:** tasks marked ∥ within a phase touch separate files and can run in their own
  sessions at the same time. Everything else runs in order.

## Testing strategy

Three layers, each catching what the one below can't:

| Layer | Tool | Runs | Catches |
|---|---|---|---|
| Unit and route tests | Vitest (exists: server 56, mobile 20) | Every commit, CI | Logic, validation, auth rules, the API envelope |
| End-to-end browser tests | Playwright test runner in `apps/server/e2e/` (new), on **Chromium** (desktop, tablet, phone), plus **Obscura** for the server-rendered route checks tagged `@obscura` | Every PR, CI | Broken journeys: login, cookies, forms, navigation |
| Browser-agent passes | `visual-check` agent with the built-in browser, against the demo server | End of every UI task and every phase | Layout, overflow, contrast, console errors, kiosk and phone sizing — what assertions don't see |

The demo seed (`src/lib/db/seed-demo.ts`) provides a known admin login and a populated household. Both
the Playwright suite and the browser agents run against a fresh demo database, never a real one.

### Obscura

[Obscura](https://github.com/h4ckf0r0day/obscura) (Apache-2.0) is a lightweight headless browser written
in Rust: one binary of about 80 MB, with no Chromium download and no Node.js needed. Playwright drives it
over the Chrome DevTools Protocol with `chromium.connectOverCDP()`. It's the default e2e browser because
it starts fast and keeps CI light. The [A3 spike](qa/obscura-spike.md) found that it doesn't hydrate React 19, so it's limited to server-rendered checks with an injected session; anything that needs hydration runs on Chromium.

- **Install:** pinned to **v0.2.9**. On Kyle's Windows machine it's in
  `%LOCALAPPDATA%\Programs\obscura` (on the user PATH). In CI, download the Linux release tarball and
  check it against the release's `SHA256SUMS` before use.
- **Localhost:** Obscura blocks private-network addresses by default. Start it with
  `obscura serve --port 9222 --allow-private-network` so it can reach the dev server.
- **Limits:** it's its own engine, not Chromium. Its README says long-tail CSS, some Web APIs and font
  rendering can differ, and its CDP support is a subset of Chromium's. So viewport layout, tap-target
  sizes, screenshots and the docs-site screenshots run on Chromium, and a spec that fails only on
  Obscura is checked on Chromium before it's treated as an app bug.
- **For agents:** `obscura mcp` is an MCP server with browser tools, a lighter option than the built-in
  browser for quick text and DOM checks (task A8).

---

## Phase 0: tracking and evidence (do first)

Tracking issue: [#20](https://github.com/kyletaylored/home-cms/issues/20)

Sets up what the [tracking rules](#how-each-session-works) rely on. Run it before any more phase work.

| # | Task | Owner | Done when |
|---|---|---|---|
| [T1](https://github.com/kyletaylored/home-cms/issues/16) 👤 ✅ | Create the "Home CMS roadmap" GitHub Project with its `Status` and `Phase` fields, and the `phase:0`, `phase:a`–`phase:f`, `needs-kyle` and `1.0` labels. Claude prepares the `gh` commands; Kyle OKs creating them, because they're public | Kyle | The Project and labels exist |
| [T2](https://github.com/kyletaylored/home-cms/issues/17) ✅ | Backfill the issues: a tracking issue per phase (Phase 0 included), an issue per task with its sub-issue link and labels, closed for the ✅ tasks (each linking the PR that did it). Add every issue to the Project with the right `Status` and `Phase`, and link each task row in this file to its issue | main session (`gh`; no project agent covers it) | Every task row links an issue; the board matches this file |
| [T3](https://github.com/kyletaylored/home-cms/issues/18) ✅ | CI evidence: on the `chromium-*` projects (the `chromium()` helper in `playwright.config.ts`, all three viewports; not `setup`), set `screenshot: "on"` and `video: "retain-on-failure"`. Set `trace: "on"` on `chromium-desktop` (every spec, so each journey has a step-by-step replay) and keep `"retain-on-failure"` on tablet and phone, to keep the artifact small. In `ci.yml`, upload the Playwright report with `if: ${{ !cancelled() }}` instead of `if: failure()`, and link the artifact in the job summary | test | A PR's e2e run has a downloadable report with an end-of-test screenshot per test and a desktop trace for each journey |
| [T4](https://github.com/kyletaylored/home-cms/issues/19) ✅ | Add a recording script (`pnpm --filter server e2e:record <spec>`) that runs one journey spec on `chromium-desktop` against the e2e server with video on, and writes the video to a known folder, so a session can send it to Kyle | test | Running it on `planner.spec.ts` produces a playable video |

**Exit criteria:** T1–T4 are done, the board matches this file, and one PR's e2e run shows the report
artifact.

## Phase A: test harness

Tracking issue: [#29](https://github.com/kyletaylored/home-cms/issues/29)

Comes first, so that every later phase is verified the same way.

| # | Task | Owner | Done when |
|---|---|---|---|
| [A1](https://github.com/kyletaylored/home-cms/issues/21) ✅ | Make the `demo:*` scripts work on Windows and Linux. They use POSIX `DATABASE_PATH=... cmd` syntax, which fails in PowerShell. Use `cross-env` or read the path inside the scripts. Add one `demo:reset` script that deletes, migrates and seeds `data/demo.db`. | api | `pnpm --filter server demo:reset && pnpm --filter server demo:dev` works in PowerShell and bash |
| [A2](https://github.com/kyletaylored/home-cms/issues/22) ✅ | Add `.claude/launch.json` with a `server-demo` configuration (runs `demo:reset` then `demo:dev`, port 3000), so browser agents can start the app with `preview_start`. | test | `preview_start server-demo` opens the logged-out home page |
| [A3](https://github.com/kyletaylored/home-cms/issues/23) ✅ | Spike Obscura against the app: start the demo server and `obscura serve --allow-private-network`, connect with `playwright-core`, then log in and load `/dashboard`. Record what works (React 19 hydration, the login cookie, client navigation) and what doesn't, in a short note in `docs/qa/`. | test | The note exists, and says which specs can run on Obscura |
| [A4](https://github.com/kyletaylored/home-cms/issues/24) ✅ | Add the Playwright test runner to `apps/server`: `playwright.config.ts` with `webServer` entries for the demo server and Obscura, and a global setup that logs in once and saves `storageState`. Two projects: `obscura` (fixture using `connectOverCDP`, the default) and `chromium` (desktop 1280×800, tablet 768×1024, phone 375×812). Add `test:e2e` and `test:e2e:chromium` scripts. | test | `pnpm --filter server test:e2e` runs locally and is green with one placeholder spec on each project |
| [A5](https://github.com/kyletaylored/home-cms/issues/25) ✅ | Smoke spec: log in, visit every route in the [checklist](#browser-checklist), assert a heading renders and no console errors or failed requests occur, then log out. It runs on Obscura; the viewport checks run on Chromium. | test | Green on both projects |
| [A6](https://github.com/kyletaylored/home-cms/issues/26) ✅ | CI: add an `e2e` job to `ci.yml`: build shared, download the pinned Obscura tarball and check its SHA256, install Chromium only for the `chromium` project, run the suite, and upload the Playwright report and traces on failure. | test | The job runs on a PR and fails when a smoke check is broken on purpose |
| [A7](https://github.com/kyletaylored/home-cms/issues/27) ✅ | Write `docs/qa/browser-checklist.md` from the [checklist](#browser-checklist) below: the route, what must be visible, and what to look at per viewport. This is the script the `visual-check` agent follows. | test | Exists; a `visual-check` run against it returns a per-route report |
| [A8](https://github.com/kyletaylored/home-cms/issues/28) 👤 ✅ | Optional: register Obscura's MCP server so agents can use it for quick DOM checks: `claude mcp add obscura --scope user -- obscura mcp --allow-private-network` (Kyle runs it; it changes Claude Code's config). Add a line to the `test` agent on when to use it versus the built-in browser. | Kyle, test | `/mcp` lists `obscura` in a new session |

**Exit criteria:** the e2e job is green in CI, and one full `visual-check` pass has been recorded, with its
findings filed as issues labelled `1.0`.

## Phase B: deployable (the TrueNAS blockers)

Tracking issue: [#36](https://github.com/kyletaylored/home-cms/issues/36)

| # | Task | Owner | Done when |
|---|---|---|---|
| [B1](https://github.com/kyletaylored/home-cms/issues/30) ✅ | Fix the cookie `secure` flag: derive it from the request scheme or `NEXTAUTH_URL`, with a `COOKIE_SECURE` override (`login/actions.ts:37,44`, `proxy.ts:18`, `kiosk/route.ts:14`). Also move the e2e `webServer` from `next dev` to `next build && next start`: under `next dev`, on-demand compiles make parallel UI logins flaky (9 at once: 3–4 pass; the API handles 9 concurrent logins fine). | api | Unit tests cover both schemes, and an e2e test logs in against a production build over `http://` |
| [B2](https://github.com/kyletaylored/home-cms/issues/31) ∥ ✅ | Fix Docker CI: amd64 on `ubuntu-latest`, arm64 on a native `ubuntu-24.04-arm` runner, `timeout-minutes: 60`. | api | `docker-dev.yml` finishes in under 30 minutes on both architectures |
| [B3](https://github.com/kyletaylored/home-cms/issues/32) ∥ ✅ | Inject the version at build time; drop the hardcoded `"1.0.0"` in `api/health/route.ts` and `app/startup.ts`. | api | `/api/health` reports the `package.json` version, with a test |
| [B4](https://github.com/kyletaylored/home-cms/issues/33) ✅ | Build the Docker image locally and run it with a volume. This settles the Windows-only Turbopack failure. | verifier | The container starts, migrates and serves the login page |
| [B5](https://github.com/kyletaylored/home-cms/issues/34) ∥ ✅ | Rewrite the TrueNAS guide: GHCR image, `NEXTAUTH_URL`, dataset ownership (uid 1001 or `568:568`), a Custom App YAML for TrueNAS 24.10+, and backups. | docs | The guide is reviewed and the site builds |
| [B6](https://github.com/kyletaylored/home-cms/issues/35) 👤 ✅ | Make the GHCR package public and tag `v0.9.0-beta.1`. | Kyle | `release.yml` publishes the image |

**Exit criteria:** the beta image pulls without credentials and logs in over plain HTTP in a local
container.

## Phase C: core journeys under test

Tracking issue: [#47](https://github.com/kyletaylored/home-cms/issues/47)

Each task adds a Playwright spec for one journey. It also fixes what the spec finds, adds missing route
tests, and ends with a `visual-check` pass on the screens involved. The specs touch separate files, so
C2–C9 can run in parallel.

| # | Journey | Owner | Notes |
|---|---|---|---|
| [C1](https://github.com/kyletaylored/home-cms/issues/37) ✅ | Setup wizard on an empty database: create the admin, the household and the first family member | test | Needs an empty-database Playwright project |
| [C2](https://github.com/kyletaylored/home-cms/issues/38) ✅ ∥ | Meal planner: auto-fill a week, swap a meal, then generate the shopping list and check items off | test, web | |
| [C3](https://github.com/kyletaylored/home-cms/issues/39) ✅ ∥ | Recipes: create with an image upload, edit, rate, delete; check avoidance flags show for family members | test, web | Check the upload is served from `/api/uploads` |
| [C4](https://github.com/kyletaylored/home-cms/issues/40) ✅ ∥ | Chores and rewards: assign, complete, approve, earn points, redeem | test, web | Add route tests for completion and redemption |
| [C5](https://github.com/kyletaylored/home-cms/issues/41) ✅ ∥ | Calendar: create, edit and delete an event in each view; export `.ics` | test, web | Google sync is out of scope for e2e |
| [C6](https://github.com/kyletaylored/home-cms/issues/42) ✅ ∥ | Tasks and lists | test, web | |
| [C7](https://github.com/kyletaylored/home-cms/issues/43) ✅ ∥ | Family: add a member with avoidances, an icon and a colour; check the colour carries onto their items | test, web | |
| [C8](https://github.com/kyletaylored/home-cms/issues/44) ✅ ∥ | Roles: a `household_member` can't reach admin settings or users, in the UI or through the API | test, api | Add route tests for `requireRole` on admin routes |
| [C9](https://github.com/kyletaylored/home-cms/issues/45) ✅ ∥ | Kiosk mode: enter, check the touch targets are at least 56px at tablet size, exit | test, web | Runs on the `chromium` project (layout). Add route tests for `kiosk/route.ts` |
| [C10](https://github.com/kyletaylored/home-cms/issues/46) ✅ | Route tests the plan lists as missing: login, refresh and the proxy, `lib/crypto.ts`, encrypted settings, factory reset | test | Unit level, not e2e |

**Exit criteria:** every journey is green in CI, and the full `visual-check` checklist passes with no
open findings above "cosmetic".

## Phase D: dogfood on TrueNAS 👤

Tracking issue: [#54](https://github.com/kyletaylored/home-cms/issues/54)

Kyle installs and uses it. Claude prepares the configuration and fixes the issues.

| # | Task | Owner |
|---|---|---|
| [D1](https://github.com/kyletaylored/home-cms/issues/48) 👤 | Install `v0.9.0-beta.x` on TrueNAS with a dataset for `/app/data`; keep `ENCRYPTION_KEY` in a password manager | Kyle, with the guide from B5 |
| [D2](https://github.com/kyletaylored/home-cms/issues/49) 👤 | Set a ZFS snapshot task on the dataset and do one restore test into a scratch container | Kyle |
| [D3](https://github.com/kyletaylored/home-cms/issues/50) 👤 | Decide on remote access: Tailscale, or a reverse proxy with TLS | Kyle |
| [D4](https://github.com/kyletaylored/home-cms/issues/51) 👤 | Optional: a Google OAuth client for calendar sync, then turn on `GCAL_ENABLED` | Kyle; Claude documents the steps |
| [D5](https://github.com/kyletaylored/home-cms/issues/52) 👤 | Set up the kitchen display in kiosk mode on a tablet or wall screen | Kyle |
| [D6](https://github.com/kyletaylored/home-cms/issues/53) | Two to four weeks of use. File every bug and papercut as an issue labelled `1.0`, each with a failing e2e or unit test where one can reproduce it | Kyle files; test, then the owning agent fixes |

**Exit criteria:** no open `1.0` issues marked blocking.

## Phase E: 1.0 scope

Tracking issue: [#61](https://github.com/kyletaylored/home-cms/issues/61)

| # | Task | Owner | Done when |
|---|---|---|---|
| [E1](https://github.com/kyletaylored/home-cms/issues/55) | Fix the `1.0` issues from dogfooding, each with a regression test | per issue | The `1.0` milestone is closed |
| [E2](https://github.com/kyletaylored/home-cms/issues/56) ✅ ∥ | PWA: manifest, icons, installability (web-first mobile decision) | web | Lighthouse "installable" passes; a `visual-check` pass at phone size |
| [E3](https://github.com/kyletaylored/home-cms/issues/57) ✅ ∥ | Show Google Calendar sync conflicts and errors in the UI (`openapi/paths/calendar-tasks.ts:33`) | api, web | An e2e test with a stubbed failing sync shows the error |
| [E4](https://github.com/kyletaylored/home-cms/issues/58) ∥ 👤 | Licensing and monetization research: Claude writes a `docs/` decision note from the plan's research task, and Kyle decides | Kyle decides | Licence chosen; `LICENSE` updated if it changes |
| [E5](https://github.com/kyletaylored/home-cms/issues/59) ∥ | Start the shared data layer: move the API client and data hooks into a workspace package | mobile, web | Web and mobile both import it; tests green |
| [E6](https://github.com/kyletaylored/home-cms/issues/60) | In a session with the ShadCN Studio MCP connected, confirm its tool names and fix them in rule 8 and the `web` agent if they differ. Move the Studio `.env` to `apps/server/.env` (👤) and check that `npx shadcn@latest view @ss-components/button-01` works | web | The CLI and the MCP both reach the registries |

**Exit criteria:** everything above is merged, CI is green, and a full `visual-check` pass is clean.

## Phase F: release

Tracking issue: [#66](https://github.com/kyletaylored/home-cms/issues/66)

| # | Task | Owner | Done when |
|---|---|---|---|
| [F1](https://github.com/kyletaylored/home-cms/issues/62) ✅ ∥ | Clean up the PRD: mark shipped phases, remove the dead checkboxes, move what's planned into a roadmap page, mark the chores spec as implemented | docs | The site builds |
| [F2](https://github.com/kyletaylored/home-cms/issues/63) ∥ ✅ | Docs site: new hero copy (family-hub positioning) and real screenshots. Capture them with a Playwright script against the demo data, so they can be regenerated | docs, test | No placeholder left in `Hero.astro` |
| [F3](https://github.com/kyletaylored/home-cms/issues/64) | Set versions to `1.0.0` and set up generated release notes or a CHANGELOG | api | |
| [F4](https://github.com/kyletaylored/home-cms/issues/65) 👤 | Tag `v1.0.0`, and point TrueNAS at the `:1` tag | Kyle | The family install runs 1.0 |

**Exit criteria:** the [goal](#goal) is met.

## After 1.0

Phases 4 (portable server and the Cloudflare deploy) and 5 (native app) in the
[plan](release-1.0-plan.md#phase-4-1x-portable-server-and-the-cloudflare-deploy). Break them into tasks
here once 1.0 ships.

---

## Browser checklist

Seed of `docs/qa/browser-checklist.md` (task A7). Check every route at desktop 1280×800, tablet
768×1024 and phone 375×812, logged in as the demo admin unless marked otherwise.

| Route | Must show | Look for |
|---|---|---|
| `/login` (logged out) | The login form and "Sign in with Google" if configured | The form fits at phone size |
| `/setup` (empty database) | The wizard's first step | |
| `/dashboard` | The widget grid with demo data | Widgets reflow at tablet and phone size; no overlapping |
| `/planner` | This week's grid | 7 columns on desktop, a stacked list on phone |
| `/recipes`, `/recipes/[id]` | The list with images; detail with ingredients and steps | Images load from `/api/uploads`; avoidance flags |
| `/recipes/new`, `/recipes/generate` | The recipe form; the AI generator | The generator explains what's missing when no AI key is set |
| `/shopping` | The list grouped by section | Check-off tap targets |
| `/chores`, `/rewards` | Assigned chores per member; reward balances | Member colours carry through |
| `/calendar` | Each view (month, week, day, agenda) | Events don't overflow their cells |
| `/lists` | Lists and tasks | |
| `/family` | Members with icons and colours | |
| `/profile` | Avatar (Gravatar or initials), name, email | |
| `/settings` (every section) | AI providers, notifications, units, kiosk, integrations | Secrets never shown in plain text |
| `/pair` | The page a setup link from Settings opens on a new kitchen screen. Without a link, it shows a code to approve | Works signed out |
| `/pair/approve` | Where that code leads: a signed-in family manager approves the tablet | Signed out, it asks for a login |
| `/users` | The user list with roles | Hidden from `household_member` |
| `/kiosk` | Not a page: sets the kiosk cookie and redirects to `/dashboard` with the trimmed nav; `/kiosk/exit` clears it | Tap targets at least 56px; readable from across a room at tablet size |

Every route: no console errors, no failed network requests, no horizontal scroll at phone size, and
visible focus states when tabbing through.
