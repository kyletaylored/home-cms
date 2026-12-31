import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { NotificationChoiceSchema, UpdateNotificationChoiceSchema } from "@home-cms/shared";
import { bearerAuth, commonErrors, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerNotificationPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/notifications",
    tags: ["Notifications"],
    summary: "Get the signed-in member's notifications (bell dropdown)",
    description:
      "Newest first, at most 50. Notifications about how things are now (task_due, dinner_tonight) are brought up to " +
      "date first: a task that is done has none. Returns an empty array if the account has no linked family member.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.Notification), "The notifications"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/notifications/{id}/read",
    tags: ["Notifications"],
    summary: "Mark a single notification read",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Marked read, or there is no such notification"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/notifications/read-all",
    tags: ["Notifications"],
    summary: "Mark all of the signed-in member's unread notifications read",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({}), "All unread notifications marked read"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/notifications/preferences",
    tags: ["Notifications"],
    summary: "List the kinds of notification the signed-in member can get, and which are on",
    description: "Only the kinds for their role. Empty if the account has no linked family member.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(NotificationChoiceSchema), "The kinds"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/notifications/preferences",
    tags: ["Notifications"],
    summary: "Turn one kind of notification on or off for the signed-in member",
    security: bearerAuth,
    request: { body: { content: { "application/json": { schema: UpdateNotificationChoiceSchema } } } },
    responses: {
      200: jsonResponse(z.array(NotificationChoiceSchema), "All the kinds, after the change"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });
}
