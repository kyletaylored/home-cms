import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { PaginatedSchema } from "@home-cms/shared";
import { bearerAuth, commonErrors, errorResponse, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

export function registerAssistantPaths(registry: OpenAPIRegistry) {
  registry.registerComponent("securitySchemes", "connectionSecret", {
    type: "http",
    scheme: "bearer",
    description:
      "The secret of an AI assistant's connection, from POST /api/mcp-connections. Only POST /api/mcp accepts it, and " +
      "that operation accepts nothing else.",
  });

  registry.registerPath({
    method: "post",
    path: "/mcp",
    tags: ["AI assistants"],
    summary: "The MCP endpoint for AI assistants",
    description:
      "Model Context Protocol over streamable HTTP, without sessions. The body is one JSON-RPC message, and so is the " +
      "answer: use an MCP client rather than calling it by hand. `tools/list` returns the tools this connection may use. " +
      "Settings, users, keys, PINs, backups, resets and spending have no tool. Errors before the protocol starts use the " +
      "usual envelope. The limit is 120 requests per minute for each connection, and 256 KB for each request.",
    security: [{ connectionSecret: [] }],
    request: { body: jsonBody(z.looseObject({ jsonrpc: z.literal("2.0"), method: z.string() }), "A JSON-RPC message") },
    responses: {
      200: {
        description: "A JSON-RPC response, as JSON or as one server-sent event for clients of older MCP versions",
        content: {
          "application/json": { schema: z.looseObject({ jsonrpc: z.literal("2.0") }) },
          "text/event-stream": { schema: z.string() },
        },
      },
      202: { description: "A notification was received" },
      400: errorResponse("Not one valid message"),
      401: errorResponse("The secret is missing, wrong or was disconnected", "UNAUTHORIZED"),
      403: errorResponse("Sent by a web page from another address", "FORBIDDEN"),
      406: { description: "The Accept header leaves out application/json or text/event-stream" },
      413: errorResponse("The request is larger than 256 KB"),
      415: { description: "The Content-Type isn't application/json" },
      429: {
        ...errorResponse("More than 120 requests in a minute", "RATE_LIMITED"),
        headers: { "Retry-After": { description: "Seconds to wait", schema: { type: "integer" as const } } },
      },
    },
  });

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
      "Family manager or admin. Newest first. Only changes are logged, not what an assistant looked at. A nightly job " +
      "keeps 90 days and at most 1,000 entries.",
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
