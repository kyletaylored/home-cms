import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { bearerAuth, commonErrors, errorResponse, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerDevicePaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/devices",
    tags: ["Screens"],
    summary: "List the kitchen screens that work without a login",
    description:
      "Family manager or admin. `status` is `pending` until the setup link is used, `expired` if it wasn't used in time, " +
      "and then `paired`.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.Device), "The household's screens, newest first"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/devices",
    tags: ["Screens"],
    summary: "Add a kitchen screen and get its setup link",
    description:
      "Family manager or admin. Returns a six-character code and a link that each set up the same screen, once, within 10 " +
      "minutes. Only their hashes are stored, so they can't be fetched again. The link carries its token after `#`, which " +
      "browsers don't send to the server.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.CreateDevice) },
    responses: {
      201: jsonResponse(Schemas.CreateDeviceResponse, "The new screen, its code and its setup link"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/devices/{id}",
    tags: ["Screens"],
    summary: "Remove a kitchen screen",
    description: "Family manager or admin. The screen loses access at once, and an unused setup link stops working.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Removed"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/devices/pair",
    tags: ["Screens"],
    summary: "Turn this browser into a kitchen screen",
    description:
      "Public, because a new tablet has no login. Send `code` or `token` from the setup link. On success the response sets " +
      "the httpOnly `deviceToken` and `kiosk_mode` cookies and ends any login in this browser. Wrong codes are limited to 10 " +
      "per address and 30 for the whole server within 15 minutes. Tokens can't be guessed and aren't limited.",
    request: { body: jsonBody(Schemas.PairDevice) },
    responses: {
      200: jsonResponse(Schemas.PairedDevice, "This browser is now a kitchen screen"),
      400: commonErrors[400],
      401: errorResponse("The code or link is wrong, expired or already used", "UNAUTHORIZED"),
      429: {
        ...errorResponse("Too many wrong codes", "RATE_LIMITED"),
        headers: {
          "Retry-After": { description: "Seconds until a code is accepted again", schema: { type: "integer" as const } },
        },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/devices/requests",
    tags: ["Screens"],
    summary: "Ask to become a kitchen screen",
    description:
      "Public, because a new tablet has no login. Show `code` on the tablet, for a Family manager or admin to approve within 10 " +
      "minutes, and keep `secret` there. Only the newest 5 from each address wait at the same time, and 50 for the whole server.",
    responses: {
      201: jsonResponse(Schemas.DeviceRequestStarted, "The code to show, and the secret to claim the screen with"),
      429: errorResponse("Too many tablets are asking at once", "RATE_LIMITED"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/devices/requests/claim",
    tags: ["Screens"],
    summary: "Turn this browser into a kitchen screen once it is approved",
    description:
      "Public. Ask every few seconds with the `secret`. Once approved, the response says `paired`, sets the httpOnly " +
      "`deviceToken` and `kiosk_mode` cookies and ends any login in this browser. The same secret gives the same answer for another minute, in case it got lost.",
    request: { body: jsonBody(Schemas.ClaimDeviceRequest) },
    responses: {
      200: jsonResponse(Schemas.DeviceRequestClaim, "Still waiting, or now a kitchen screen"),
      400: commonErrors[400],
      401: errorResponse("The request has expired, or its screen was removed", "UNAUTHORIZED"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/devices/requests/{code}",
    tags: ["Screens"],
    summary: "See which tablet is asking",
    description: "Family manager or admin. The code may be in lower case or have a dash. `deviceLabel` is what the tablet says it is.",
    security: bearerAuth,
    request: { params: z.object({ code: z.string() }) },
    responses: {
      200: jsonResponse(Schemas.DeviceRequest, "The tablet that is waiting with this code"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/devices/requests/{code}/approve",
    tags: ["Screens"],
    summary: "Approve a tablet as a kitchen screen",
    description: "Family manager or admin. Adds the screen with this name. The tablet then collects its access with its secret.",
    security: bearerAuth,
    request: { params: z.object({ code: z.string() }), body: jsonBody(Schemas.CreateDevice) },
    responses: {
      201: jsonResponse(Schemas.Device, "The new screen, `pending` until the tablet has collected its access"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });
}
