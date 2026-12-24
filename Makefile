.PHONY: dev build run mail mail-stop up down postal-up postal-init postal-down demo demo-reset

# Every app's dev server, in parallel (turbo run dev)
dev:
	pnpm dev

# Demo mode — runs apps/server against a completely separate SQLite file
# (apps/server/data/demo.db), migrated and seeded with a realistic household
# (chores with completion history, rewards, a meal plan, calendar events,
# tasks, notifications — see apps/server/src/lib/db/seed-demo.ts) on first
# run. Never touches the real dev/production database, so it's safe to
# click around destructively. Log in with username "demo" / password
# "demo1234" (printed again by seed-demo.ts on every seed run).
demo:
	pnpm --filter server demo:migrate
	pnpm --filter server demo:seed
	pnpm --filter server demo:dev

# Recreates the demo database from scratch: delete, migrate, seed.
demo-reset:
	pnpm --filter server demo:reset

# Maildev — catches every email the app sends (password reset, magic
# links) instead of needing real SMTP creds during local dev. Web UI at
# http://localhost:1080; point Settings > SMTP at host=localhost, port=1025,
# no auth, secure=off.
mail:
	docker compose -f docker/docker-compose.dev.yml up -d

mail-stop:
	docker compose -f docker/docker-compose.dev.yml down

COMPOSE_FILES := -f docker/docker-compose.yml -f docker/docker-compose.otel.yml -f docker/docker-compose.dev.yml -f docker/docker-compose.traefik.yml

# Fully containerized alternative to `make run` — builds the production
# Docker image and runs the whole stack (server, OTel collector, Maildev,
# Traefik) via Compose, the same way an actual self-hosted install works (no
# turbo/node on the host at all). Generates docker/.env with fresh secrets
# on first run only, so they persist across restarts instead of
# invalidating sessions/encrypted settings every time. Traefik fronts
# everything on *.localhost hostnames (no DNS/hosts-file setup needed) —
# direct ports below still work too.
up:
	@test -f docker/.env || { \
		echo "Generating docker/.env with fresh secrets (first run only)"; \
		{ \
			echo "JWT_SECRET=$$(openssl rand -hex 32)"; \
			echo "NEXTAUTH_SECRET=$$(openssl rand -hex 32)"; \
			echo "ENCRYPTION_KEY=$$(openssl rand -hex 32)"; \
		} > docker/.env; \
	}
	COMPOSE_BAKE=true docker compose $(COMPOSE_FILES) --env-file docker/.env up -d --build
	@echo ""
	@echo "home-cms:       http://app.localhost   (direct: http://localhost:$${PORT:-4663})"
	@echo "maildev UI:     http://mail.localhost  (direct: http://localhost:1080, SMTP: localhost:1025)"
	@echo "otel collector: localhost:4317 (gRPC) / localhost:4318 (HTTP) — idle unless OTEL_ENABLED=1"

down:
	docker compose $(COMPOSE_FILES) --env-file docker/.env down

# Optional, advanced: a fully self-hosted mail server (postalserver.io) as
# an alternative to pointing Settings > SMTP at an existing provider. Heavier
# than most self-hosters need — see docs/self-hosting for the DNS
# (SPF/DKIM/rDNS) requirements needed for outbound mail to actually be
# delivered, not spam-foldered.
postal-up:
	docker compose -f docker/docker-compose.postal.yml -f docker/docker-compose.traefik.yml up -d
	@echo ""
	@echo "postal UI: http://postal.localhost  (direct: http://localhost:$${POSTAL_WEB_PORT:-5000})"

# One-time: creates Postal's DB schema. Run once after the first postal-up,
# then use Postal's own web UI (http://postal.localhost) to create an
# organization, mail server, and SMTP credentials.
postal-init:
	docker compose -f docker/docker-compose.postal.yml run --rm postal postal initialize

postal-down:
	docker compose -f docker/docker-compose.postal.yml -f docker/docker-compose.traefik.yml down

# Production build of every app (turbo run build)
build:
	pnpm build

# Build, then run apps/server the same way docker/Dockerfile does. Next's
# output: "standalone" build (apps/server/next.config.mjs) means `next
# start`/`pnpm --filter server start` prints a warning and doesn't serve
# correctly — the standalone server.js needs .next/static, public/, and
# drizzle/ (read by the startup migration runner) copied alongside it,
# exactly like the Dockerfile's COPY steps.
run: build
	mkdir -p apps/server/.next/standalone/apps/server/.next
	cp -r apps/server/.next/static apps/server/.next/standalone/apps/server/.next/static
	cp -r apps/server/public apps/server/.next/standalone/apps/server/public
	cp -r apps/server/drizzle apps/server/.next/standalone/apps/server/drizzle
	node apps/server/.next/standalone/apps/server/server.js
