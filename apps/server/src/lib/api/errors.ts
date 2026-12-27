export const ErrorCodes = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  CONFLICT: "CONFLICT",
  INTERNAL: "INTERNAL",
  AI_NOT_CONFIGURED: "AI_NOT_CONFIGURED",
  AI_PARSE_FAILED: "AI_PARSE_FAILED",
  IMAGES_NOT_CONFIGURED: "IMAGES_NOT_CONFIGURED",
  CALENDAR_ERROR: "CALENDAR_ERROR",
  SETUP_REQUIRED: "SETUP_REQUIRED",
  PIN_LOCKED: "PIN_LOCKED",
  RATE_LIMITED: "RATE_LIMITED",
  RECIPE_IMPORT_FAILED: "RECIPE_IMPORT_FAILED",
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/**
 * Thrown by code that both the REST routes and the assistant tools (lib/mcp/tools.ts) call. `message` is shown to the
 * person or the assistant, so it never holds anything secret. Routes turn it into the error envelope with `respond`.
 */
export class ServiceError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

export const notFoundError = (message: string) => new ServiceError(ErrorCodes.NOT_FOUND, message, 404);
export const invalidError = (message: string) => new ServiceError(ErrorCodes.VALIDATION_ERROR, message, 400);
