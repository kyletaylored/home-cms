import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { bearerAuth, commonErrors, conflict, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerJobPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/jobs",
    tags: ["Jobs"],
    summary: "List code-defined scheduled jobs and their latest run state",
    description:
      "Admin only. Returns every job defined in code along with its persisted last run status, " +
      "timestamps, duration, summary/error, and next scheduled run in the household time zone.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.ScheduledJob), "Scheduled jobs with current state"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/jobs/{id}/run",
    tags: ["Jobs"],
    summary: "Run a scheduled job immediately",
    description:
      "Admin only. Runs the job synchronously and returns its updated state. When a job has " +
      "nothing to do because it is turned off or unconfigured, it records `lastStatus: \"skipped\"` " +
      "with a plain-English `lastSummary`. Job execution failures are recorded on the job " +
      "(`lastStatus: \"failed\"`, `lastError`) and returned as 200. Returns 409 if the job is " +
      "already running and 404 if the job id is unknown.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(Schemas.ScheduledJob, "Updated job state after the run finishes"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
      409: conflict,
    },
  });
}
