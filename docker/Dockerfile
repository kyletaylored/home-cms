FROM node:24-alpine AS base
RUN apk add --no-cache python3 make g++
# Pin pnpm to the exact version in package.json's "packageManager" field via
# corepack, rather than an unpinned `npm install -g pnpm` — a newer pnpm
# major can silently stop reading settings from different config files
# (e.g. pnpm 10+ no longer reads the "pnpm" key in package.json), causing
# this image to build differently than local dev without any visible error.
RUN corepack enable && corepack prepare pnpm@9.0.0 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/server/package.json ./apps/server/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY . .
RUN pnpm --filter @home-cms/shared build
ENV NEXT_TELEMETRY_DISABLED=1
# Stamped by CI with the release version (see release.yml); empty falls back to package.json.
ARG APP_VERSION=""
ENV APP_VERSION=$APP_VERSION
# Also from CI: the commit and repository this image was built from. Empty for a local build.
ARG GIT_SHA=""
ARG GIT_REPOSITORY_URL=""
ENV GIT_SHA=$GIT_SHA GIT_REPOSITORY_URL=$GIT_REPOSITORY_URL
# `next build` statically prerenders "/" and "/setup", which query the
# settings table — the DB must have its schema (no seed data needed)
# before the build runs, or those pages fail to prerender. Build-time-only
# DB, discarded after this stage (only .next/standalone is copied out).
ENV DATABASE_PATH=/tmp/build.db
RUN pnpm --filter server db:migrate
RUN pnpm --filter server build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# A Datadog Agent uses this as the service of the container's logs and metrics. Keep it equal to
# DEFAULT_SERVICE_NAME in apps/server/src/lib/telemetry/config.ts so they line up with the traces. The image
# workflows add the matching version label. There is no OTEL_SERVICE_NAME here: it would override a
# service.name that someone sets in OTEL_RESOURCE_ATTRIBUTES.
LABEL com.datadoghq.tags.service="home-cms"
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app/apps/server/.next/standalone ./
COPY --from=builder /app/apps/server/.next/static ./apps/server/.next/static
COPY --from=builder /app/apps/server/public ./apps/server/public
COPY --from=builder /app/apps/server/drizzle ./apps/server/drizzle
# Create .next/cache as sticky world-writable so Next.js standalone can write cache files
# whether the container runs as nextjs (1001:1001), TrueNAS apps (568:568), or any arbitrary UID.
RUN mkdir -p /app/apps/server/.next/cache && chmod 1777 /app/apps/server/.next/cache
RUN mkdir -p /app/data && chown nextjs:nodejs /app/data
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
# The server changes into its own folder on start, so the app's relative default (./data) would land
# somewhere this user can't write.
ENV DATABASE_PATH=/app/data/home-cms.db
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1
CMD ["node", "apps/server/server.js"]
