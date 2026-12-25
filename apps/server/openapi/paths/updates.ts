import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { bearerAuth, commonErrors, conflict, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerUpdatePaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/updates",
    tags: ["Updates"],
    summary: "Get current version, latest available release, and update-check setting",
    description:
      "Admin only. Returns the running app version, release channel (`stable` or `prerelease`), " +
      "whether daily automatic update checks are enabled, the latest known release from GitHub " +
      "(if any), a validated release-notes link, and the next scheduled check time. Never sends " +
      "household data when checking GitHub and never updates automatically.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.UpdateStatus, "Current update status"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/updates",
    tags: ["Updates"],
    summary: "Enable or disable daily automatic update checks",
    description:
      "Admin only. Toggles the scheduled `update-check` job on or off. Manual checks remain " +
      "available via `POST /updates/check`.",
    security: bearerAuth,
    request: {
      body: jsonBody(Schemas.UpdateCheckSettings, "Update-check preference"),
    },
    responses: {
      200: jsonResponse(Schemas.UpdateStatus, "Updated status"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/updates/check",
    tags: ["Updates"],
    summary: "Check GitHub Releases for a newer version immediately",
    description:
      "Admin only. Runs the `update-check` scheduled job synchronously using the shared job lock. " +
      "Sends no household data, cookies, tokens, or instance identifiers. Network, timeout, and " +
      "response-format failures are handled gracefully and returned as 200 with " +
      "`status.lastOutcome: \"unavailable\"`.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.UpdateCheckRunResponse, "Completed update-check job state and status"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
      409: conflict,
    },
  });
}
