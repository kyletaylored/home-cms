import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { bearerAuth, commonErrors, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerDevicePaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/devices",
    tags: ["Devices"],
    summary: "List paired, pending, expired, and revoked kitchen screens",
    description:
      "Family manager or admin only. Device tokens are denied. Never returns token hashes or secrets.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.Device), "List of household screens"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/devices",
    tags: ["Devices"],
    summary: "Create a pending screen and generate a 10-minute single-use setup code and link",
    description:
      "Family manager or admin only. Device tokens are denied. Returns the plaintext 6-character " +
      "Crockford Base32 setup code and setup URL once; only SHA-256 hashes are stored in the database.",
    security: bearerAuth,
    request: {
      body: jsonBody(Schemas.CreateDevice, "Screen name"),
    },
    responses: {
      201: jsonResponse(Schemas.CreateDeviceResponse, "Pending screen and one-time pairing credentials"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/devices/{id}",
    tags: ["Devices"],
    summary: "Revoke a paired or pending kitchen screen",
    description:
      "Family manager or admin only. Clears the stored token hash, sets `revokedAt`, and removes " +
      "any unconsumed pairing codes so the device immediately loses access.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: jsonResponse(Schemas.RevokeDeviceResponse, "Revoked screen identifier and timestamp"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/devices/pair",
    tags: ["Devices"],
    summary: "Pair a kitchen screen using a single-use setup code or link token",
    description:
      "Public endpoint (no login required). Atomically consumes the short-lived pairing credential " +
      "and sets HttpOnly `deviceToken` and `kiosk_mode` cookies on the response.",
    request: {
      body: jsonBody(Schemas.PairDevice, "Either a 6-character setup code or a link token"),
    },
    responses: {
      200: jsonResponse(Schemas.PairedDevice, "Paired screen details (device cookie set)"),
      400: commonErrors[400],
      401: commonErrors[401],
    },
  });
}
