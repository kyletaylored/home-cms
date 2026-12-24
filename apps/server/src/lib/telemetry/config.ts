import { APP_VERSION } from "@/lib/version";

/** Matches the published image's short name, which is what a Datadog Agent calls the container's logs and metrics. */
export const DEFAULT_SERVICE_NAME = "home-cms";

/** Off unless OTEL_ENABLED=1. The standard OTEL_SDK_DISABLED=true also turns it off. */
export function isOtelEnabled(): boolean {
  return process.env.OTEL_ENABLED === "1" && process.env.OTEL_SDK_DISABLED?.trim().toLowerCase() !== "true";
}

/**
 * What this build knows about itself. Everything here is a default: OTEL_RESOURCE_ATTRIBUTES and
 * OTEL_SERVICE_NAME win (see buildResource in otel.ts).
 */
export function buildResourceAttributes(): Record<string, string> {
  const attributes: Record<string, string> = {
    "service.name": DEFAULT_SERVICE_NAME,
    "service.version": APP_VERSION,
  };
  // Inlined at build time by next.config.mjs. Only the published images have them.
  if (process.env.GIT_SHA) attributes["vcs.ref.head.revision"] = process.env.GIT_SHA;
  if (process.env.GIT_REPOSITORY_URL) attributes["vcs.repository.url.full"] = process.env.GIT_REPOSITORY_URL;
  return attributes;
}

/** Container health checks poll this every 30 seconds, which would drown out a household's real traffic. */
export function isHealthCheck(url: string | undefined): boolean {
  return url?.split("?")[0] === "/api/health";
}
