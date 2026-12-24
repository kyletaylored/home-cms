# Home CMS

[![CI](https://github.com/kyletaylored/home-cms/actions/workflows/ci.yml/badge.svg)](https://github.com/kyletaylored/home-cms/actions/workflows/ci.yml)
[![Deploy docs](https://github.com/kyletaylored/home-cms/actions/workflows/deploy-docs.yml/badge.svg)](https://github.com/kyletaylored/home-cms/actions/workflows/deploy-docs.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**An open-source, self-hosted family organization system** — a shared household hub for planning,
calendars, chores, and coordination, running on hardware you own instead of a paid cloud
subscription. A Docker image runs on any home PC or NAS and serves both a web UI and a REST API. A
companion mobile app connects to that server by URL and credentials, so the whole family can plan,
check the calendar, and coordinate from their phones — no subscriptions, no third-party cloud, no
telemetry. Your data stays on hardware you own.

📖 **[Read the docs](https://kyletaylored.github.io/home-cms/)** — self-hosting guides, mobile
app setup, feature docs, and the full API reference.

## What's inside

A weekly meal planner with one-tap auto-fill (respects per-family-member food avoidances and a
configurable weekday/weekend complexity budget), a recipe library with schema.org-structured recipe
pages (Google rich-results-ready), a shopping list generated automatically from the week's planned
dinners, AI recipe generation via Google Gemini, Google Calendar sync or a plain .ics export for
households that don't want to link a calendar, and a locked-down, PIN-protected **Kids Mode** where
kids browse kid-friendly recipes and vote on dinner.

## Repository structure

This is a pnpm + Turborepo monorepo:

| Path                | What it is                                                                |
| -------------------- | -------------------------------------------------------------------------- |
| `apps/server`        | Next.js 16 (React 19) REST API + web UI, backed by SQLite via Drizzle ORM |
| `apps/mobile`        | Expo (React Native) app — connects to a self-hosted server by URL          |
| `apps/site`          | Astro + Starlight marketing site and documentation                        |
| `packages/shared`    | Zod schemas, constants, and inferred types shared by the server and mobile app |
| `docker/`            | Production Dockerfile and docker-compose.yml                              |
| `.github/workflows/` | CI, tagged-release, and docs-deploy pipelines                             |

[`AGENTS.md`](AGENTS.md) is where any AI coding tool should start. Each app has its own `CLAUDE.md` describing its
conventions; the root `CLAUDE.md` and
`.claude/agents/*.md` define the specialist subagents this project was built with. See
[`apps/site/src/content/docs/reference/prd.md`](apps/site/src/content/docs/reference/prd.md) (also
published on the [docs site](https://kyletaylored.github.io/home-cms/reference/prd/)) for the
full engineering spec this project was built from, including every place the shipped build
deviates from the original plan.

## Quick start (Docker)

Create `docker/.env` with three random secrets. Do this once: with new secrets, saved API keys and
passwords can no longer be read.

Linux and macOS:

```bash
cat > docker/.env <<EOF
JWT_SECRET=$(openssl rand -hex 32)
NEXTAUTH_SECRET=$(openssl rand -hex 32)
ENCRYPTION_KEY=$(openssl rand -hex 32)
EOF
```

Windows (PowerShell):

```powershell
function New-Key { $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') }) }
"JWT_SECRET=$(New-Key)", "NEXTAUTH_SECRET=$(New-Key)", "ENCRYPTION_KEY=$(New-Key)" | Set-Content docker/.env
```

Then start it:

```bash
docker compose -f docker/docker-compose.yml up -d
```

Then open `http://localhost:4663` and complete the setup wizard. To use another port, add a line such as
`PORT=8080` to `docker/.env` and run the last command again. See the
[self-hosting docs](https://kyletaylored.github.io/home-cms/self-hosting/docker-compose/) for
the full environment variable reference (including `COOKIE_SECURE`, which is auto-detected from the
request scheme so plain `http://` LAN installs can log in), NAS-specific guides (Synology, Unraid, TrueNAS SCALE), and
backup instructions.

## Local development

Requires Node 20+ and pnpm 9.

```bash
pnpm install
pnpm --filter @home-cms/shared build

cd apps/server
cp ../../.env.example .env   # fill in JWT_SECRET, NEXTAUTH_SECRET, ENCRYPTION_KEY
pnpm db:migrate
pnpm db:seed                 # ~200 ingredients + 15 recipes, safe to re-run
pnpm dev
```

Run the mobile app or docs site the same way, from their own directories:

```bash
pnpm --filter mobile start   # Expo dev server
pnpm --filter site dev       # Astro dev server
```

## Common commands

The root `package.json` scripts are thin wrappers around Turborepo, running the same task across
every workspace that defines it (`apps/server`, `apps/mobile`, `apps/site`, `packages/shared`):

```bash
pnpm dev           # turbo run dev — starts every app's dev server in parallel
pnpm build         # turbo run build
pnpm lint          # turbo run lint
pnpm check-types   # turbo run check-types
pnpm test          # turbo run test — server: Vitest, mobile: Jest (jest-expo + Testing Library)
pnpm format        # prettier --write, not run through turbo (no per-workspace task)
pnpm build:docker  # docker build -f docker/Dockerfile -t home-cms/server:latest .
```

Prefer `make dev` / `make build` / `make run` if you don't want to remember these — see
[Makefile shortcuts](#makefile-shortcuts) below.

Run a single workspace's task directly with `pnpm --filter <name> <script>` — e.g.
`pnpm --filter server db:migrate` or `pnpm --filter mobile start` (see [Local
development](#local-development) above for the full list of per-app scripts).

## Makefile shortcuts

A minimal `Makefile` wraps the three commands used most often:

```bash
make dev     # pnpm dev — every app's dev server, in parallel
make build   # pnpm build — production build of every app
make run     # builds apps/server, then runs the standalone production server (like docker/Dockerfile)
```

Windows has no `make`: use `pnpm dev` and `pnpm build` instead, and the [Docker quick start](#quick-start-docker) in
place of `make run`, or run `make` inside WSL.

## CI/CD

- **`ci.yml`** — lint, typecheck, test, and build on every push and pull request, plus an
  `expo export` bundle smoke test for the mobile app
- **`release.yml`** — on a `v*.*.*` tag push: re-runs tests, builds and pushes a multi-arch Docker
  image to GHCR (`ghcr.io/kyletaylored/home-cms`), and cuts a GitHub Release
- **`deploy-docs.yml`** — builds the docs site and publishes it to GitHub Pages

Cut a release with:

```bash
git tag v1.0.0
git push origin v1.0.0
```

## License

[MIT](LICENSE)
