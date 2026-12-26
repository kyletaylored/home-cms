import { OpenAPIRegistry, extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
  description:
    "Access token from POST /api/auth/login or POST /api/auth/refresh. The web app also sends " +
    "this as an httpOnly `accessToken` cookie set on login, so same-origin browser requests work " +
    "without an explicit header; the mobile app must always send it as `Authorization: Bearer`.",
});

export const bearerAuth = [{ bearerAuth: [] }];

registry.registerComponent("securitySchemes", "screenCookie", {
  type: "apiKey",
  in: "cookie",
  name: "deviceToken",
  description:
    "Set by POST /api/devices/pair on a kitchen screen that works without a login. Only the operations that list it " +
    "accept it; every other one answers 401.",
});

/** For routes that use requireAuthOrDevice. */
export const bearerOrScreen: Record<string, string[]>[] = [{ bearerAuth: [] }, { screenCookie: [] }];

// `exampleCode` only sets the example shown in the docs; the schema still
// accepts any ErrorCodes value from lib/api/errors.ts.
function errorSchema(exampleCode = "VALIDATION_ERROR") {
  return z.object({
    code: z.string().openapi({ example: exampleCode }),
    message: z.string(),
  });
}

// Every route in this codebase responds with the { data, error } envelope
// from lib/api/response.ts — success responses null out `error`, failures
// null out `data`. Model both shapes through this helper so every documented
// response matches what the handler actually returns. `data` is only nullable
// where the route can succeed with null: pass `schema.nullable()` there.
export function envelope<T extends z.ZodType>(dataSchema: T) {
  return z.object({
    data: dataSchema,
    error: errorSchema().nullable(),
  });
}

export function jsonBody<T extends z.ZodType>(schema: T, description = "Request body") {
  return {
    description,
    content: { "application/json": { schema } },
    required: true,
  };
}

export function jsonResponse<T extends z.ZodType>(schema: T, description: string) {
  return {
    description,
    content: { "application/json": { schema: envelope(schema) } },
  };
}

export function errorResponse(description: string, exampleCode = "VALIDATION_ERROR") {
  const schema = z.object({ data: z.null(), error: errorSchema(exampleCode) });
  return {
    description,
    content: { "application/json": { schema } },
  };
}

// Attach to an operation's `responses` alongside its 2xx entries. Every route
// under requireAuth() can 401; every route gated by requireRole() can also
// 403. Routes with a Zod body can 400. Add 404/409 per-operation as needed.
export const commonErrors = {
  400: errorResponse("Validation failed — see error.message for the Zod issue"),
  401: errorResponse("Missing, expired, or invalid access token", "UNAUTHORIZED"),
  403: errorResponse("Authenticated, but the account's role doesn't permit this action", "FORBIDDEN"),
};

// Every route that checks the Kids Mode PIN (lib/auth/kids-pin.ts) can 429.
export const pinLocked = {
  ...errorResponse(
    "PIN_LOCKED — too many incorrect Kids Mode PIN attempts. Five wrong attempts within 15 minutes " +
      "from one device (login + client address) lock that device for 5 minutes; twenty across the " +
      "household lock every device for 15 minutes. Repeated lockouts double, up to 1 hour per device " +
      "and 24 hours household-wide. A correct PIN clears that device's count and the household's " +
      "recent failures; setting a new PIN (POST /settings/kids-pin) clears everything. While " +
      "locked, even the correct PIN is rejected.",
    "PIN_LOCKED",
  ),
  headers: {
    "Retry-After": {
      description: "Seconds until PIN checks are accepted again",
      schema: { type: "integer" as const },
    },
  },
};

export const notFound = errorResponse("No resource exists with the given id", "NOT_FOUND");
export const conflict = errorResponse("The request conflicts with existing state", "CONFLICT");
