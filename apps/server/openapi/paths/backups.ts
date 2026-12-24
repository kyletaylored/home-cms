import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { bearerAuth, commonErrors, conflict, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerBackupPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/backups",
    tags: ["Backups"],
    summary: "Get backup settings, status, disk warning, and stored backup archives",
    description:
      "Admin only. Returns backup configuration, effective destination path, whether backups share " +
      "the same disk as the database (`sameDisk`), latest run status and integrity result, next " +
      "scheduled run, and available `.tar.gz` archives.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.BackupOverview, "Current backup overview"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/backups",
    tags: ["Backups"],
    summary: "Update backup schedule, retention, and optional destination folder",
    description:
      "Admin only. Validates frequency (`hourly`, `daily`, `weekly`), retention count (`1`–`90`), " +
      "and optional absolute destination directory (cannot point inside `uploads/` or at the database file).",
    security: bearerAuth,
    request: {
      body: jsonBody(Schemas.UpdateBackupSettings, "Backup settings fields to update"),
    },
    responses: {
      200: jsonResponse(Schemas.BackupOverview, "Updated backup overview"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/backups/run",
    tags: ["Backups"],
    summary: "Run a verified backup immediately",
    description:
      "Admin only. Runs the `backup` scheduled job synchronously using the shared job lock. " +
      "Creates an online SQLite snapshot with `VACUUM INTO`, verifies it with `PRAGMA integrity_check`, " +
      "archives the database and `uploads/` (excluding `ENCRYPTION_KEY` and `.env`) into a `.tar.gz`, " +
      "and prunes older backups only after verification succeeds. Failures are recorded on the job, " +
      "notify all admins, and are returned as 200 with `job.lastStatus: \"failed\"`.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.RunBackupResponse, "Completed backup job state and refreshed overview"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
      409: conflict,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/backups/{filename}/download",
    tags: ["Backups"],
    summary: "Download a stored backup archive",
    description:
      "Admin only. Streams a single verified `.tar.gz` backup archive with `Content-Disposition: attachment`, " +
      "`X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`. Strict filename and path checks " +
      "reject traversal attempts and symlinks.",
    security: bearerAuth,
    request: {
      params: z.object({ filename: z.string() }),
    },
    responses: {
      200: {
        description: "Gzipped POSIX ustar backup archive",
        headers: {
          "Content-Disposition": {
            description: "Attachment header with the validated archive filename",
            schema: { type: "string" },
          },
          "X-Content-Type-Options": {
            description: "Always nosniff",
            schema: { type: "string" },
          },
          "Cache-Control": {
            description: "Always no-store",
            schema: { type: "string" },
          },
        },
        content: {
          "application/gzip": {
            schema: { type: "string", format: "binary" },
          },
        },
      },
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });
}
