import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { PaginatedSchema } from "@home-cms/shared";
import { bearerAuth, commonErrors, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerAssistantPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/mcp-connections",
    tags: ["AI assistants"],
    summary: "List the AI assistants that are connected",
    description:
      "Family manager or admin. Disconnected ones are left out. `effectivePermissions` is what is left of `permissions` " +
      "under the member's current role.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.McpConnection), "Working connections, newest first"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/mcp-connections",
    tags: ["AI assistants"],
    summary: "Connect an AI assistant and get its secret",
    description:
      "Family manager or admin. The assistant acts as `memberId`, who needs a login and can't have more rights than the " +
      "person making the request. The secret is only in this response: the server keeps its hash. It works for the MCP " +
      "endpoint and nowhere else in this API. Permission to change an area includes seeing it.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.CreateMcpConnection) },
    responses: {
      201: jsonResponse(Schemas.CreateMcpConnectionResponse, "The new connection and its secret"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/mcp-connections/{id}",
    tags: ["AI assistants"],
    summary: "Rename a connection or change what it can do",
    description:
      "Family manager or admin, with at least the rights of the connection's family member. Applies from the assistant's " +
      "next request.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }), body: jsonBody(Schemas.UpdateMcpConnection) },
    responses: {
      200: jsonResponse(Schemas.McpConnection, "The changed connection"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/mcp-connections/{id}",
    tags: ["AI assistants"],
    summary: "Disconnect an AI assistant",
    description: "Family manager or admin. The secret stops working at once and can't be restored.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Disconnected"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/assistant-actions",
    tags: ["AI assistants"],
    summary: "List what AI assistants changed",
    description:
      "Family manager or admin. Newest first. Only changes are logged, not what an assistant looked at. Entries are kept " +
      "for 90 days, and at most 1,000 of them.",
    security: bearerAuth,
    request: {
      query: z.object({
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      }),
    },
    responses: {
      200: jsonResponse(PaginatedSchema(Schemas.AssistantAction), "A page of changes"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });
}
