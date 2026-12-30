import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  LoginRequestSchema,
  AuthTokensSchema,
  ForgotPasswordRequestSchema,
  ResetPasswordRequestSchema,
  UpdateProfileSchema,
  CreateUserSchema,
  AdminUpdateUserSchema,
} from "@home-cms/shared";
import { bearerAuth, commonErrors, jsonBody, jsonResponse, notFound, conflict, pinLocked } from "../common";
import { Schemas } from "../components";

const LogoutRequestSchema = z.object({ refreshToken: z.string() });
const RefreshRequestSchema = z.object({ refreshToken: z.string() });
const VerifyPinRequestSchema = z.object({ pin: z.string() });
const VerifyPinResponseSchema = z.object({ valid: z.boolean() });

// GET /users joins each login's family member, or null when it has none. The
// other /users responses are the account alone. None has the raw `users` row's
// passwordHash or googleRefreshToken.
const AccountSchema = Schemas.User.extend({ createdAt: z.string() });
const UserWithMemberSchema = AccountSchema.extend({
  familyMember: Schemas.FamilyMember.nullable(),
});

export function registerAuthPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "post",
    path: "/auth/login",
    tags: ["Auth"],
    summary: "Log in with username/email + password",
    request: { body: jsonBody(LoginRequestSchema) },
    responses: {
      200: jsonResponse(AuthTokensSchema, "Authenticated"),
      400: commonErrors[400],
      401: jsonResponse(z.null(), "Invalid username or password"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/auth/logout",
    tags: ["Auth"],
    summary: "Invalidate a refresh token (mobile Bearer-token flow)",
    description:
      "Distinct from POST /auth/logout-web, which clears the web app's httpOnly session cookies.",
    request: { body: jsonBody(LogoutRequestSchema) },
    responses: {
      200: jsonResponse(z.object({}), "Logged out"),
      400: commonErrors[400],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/auth/logout-web",
    tags: ["Auth"],
    summary: "Clear the web app's session cookies",
    description: "Reads/deletes the `accessToken`/`refreshToken` httpOnly cookies directly; no body.",
    responses: {
      200: jsonResponse(z.object({}), "Logged out"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/auth/me",
    tags: ["Auth"],
    summary: "Get the current authenticated user's profile",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.User, "The authenticated user"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/auth/me",
    tags: ["Auth"],
    summary: "Update the current user's own profile",
    description:
      "Self-service edit — name/email, and optionally a password change (requires currentPassword). " +
      "Never touches role; that's admin-only via PATCH /users/{id}.",
    security: bearerAuth,
    request: { body: jsonBody(UpdateProfileSchema) },
    responses: {
      200: jsonResponse(Schemas.User, "Updated profile"),
      400: commonErrors[400],
      401: jsonResponse(z.null(), "Missing/invalid token, or currentPassword was wrong"),
      409: conflict,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/auth/refresh",
    tags: ["Auth"],
    summary: "Exchange a refresh token for a new access + refresh token pair",
    description: "Rotates the refresh token: the old one is invalidated on use. Sent again within a minute, it returns the " +
      "same new pair, in case the first answer was lost, unless that pair has been used or ended since.",
    request: { body: jsonBody(RefreshRequestSchema) },
    responses: {
      200: jsonResponse(
        AuthTokensSchema.extend({
          refreshExpiresAt: z.string().openapi({ description: "When the new refresh token ends (ISO 8601)" }),
        }),
        "New token pair",
      ),
      400: commonErrors[400],
      401: jsonResponse(z.null(), "Invalid or expired refresh token"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/auth/forgot-password",
    tags: ["Auth"],
    summary: "Request a password reset email",
    description:
      "Always returns 200 regardless of whether the identifier matched an account, whether that " +
      "account has an email, or whether SMTP is configured — this endpoint never reveals account " +
      "existence.",
    request: { body: jsonBody(ForgotPasswordRequestSchema) },
    responses: {
      200: jsonResponse(z.object({}), "Request accepted"),
      400: commonErrors[400],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/auth/reset-password",
    tags: ["Auth"],
    summary: "Complete a password reset using an emailed token",
    description:
      "Ends every session of this login, and the AI assistants connected as this person or by them.",
    request: { body: jsonBody(ResetPasswordRequestSchema) },
    responses: {
      200: jsonResponse(z.object({}), "Password reset"),
      400: commonErrors[400],
      401: jsonResponse(z.null(), "Reset link is invalid or has expired"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/auth/verify-pin",
    tags: ["Auth"],
    summary: "Verify the household's shared Kids Mode PIN",
    description:
      "Used to gate PIN-protected actions (reward redemption, payouts) — see POST /settings/kids-pin to set it. " +
      "Wrong attempts are rate limited and shared with every other PIN-gated route (see the 429 response).",
    security: bearerAuth,
    request: { body: jsonBody(VerifyPinRequestSchema) },
    responses: {
      200: jsonResponse(VerifyPinResponseSchema, "Verification result (valid: false, not an error, if the PIN is wrong)"),
      400: commonErrors[400],
      401: commonErrors[401],
      429: pinLocked,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/users",
    tags: ["Users"],
    summary: "List all login accounts (admin only)",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(UserWithMemberSchema), "All users, each with its linked family_members row if any"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/users",
    tags: ["Users"],
    summary: "Create a login account (admin only)",
    description:
      "Either links to an existing loginless family_members row via familyMemberId, or creates a " +
      "new one alongside the user.",
    security: bearerAuth,
    request: { body: jsonBody(CreateUserSchema) },
    responses: {
      201: jsonResponse(AccountSchema, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: jsonResponse(z.null(), "familyMemberId doesn't exist"),
      409: jsonResponse(z.null(), "Username already taken, or familyMemberId already has a login"),
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/users/{id}",
    tags: ["Users"],
    summary: "Update another user's account (admin only)",
    description: "Refuses to demote the last remaining admin. A new password for someone else signs them out everywhere.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(AdminUpdateUserSchema),
    },
    responses: {
      200: jsonResponse(AccountSchema, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
      409: jsonResponse(z.null(), "Would demote the last remaining admin"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/users/{id}/sign-out",
    tags: ["Users"],
    summary: "Sign a user out everywhere (admin only)",
    description: "Ends every session and every AI assistant they connected, for example when a device is lost. Access tokens already issued stop working at once.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Signed out"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/users/{id}",
    tags: ["Users"],
    summary: "Delete a user's login account (admin only)",
    description:
      "Nulls out the linked family_members.userId first (that row's own data — name, avoidances, " +
      "chore/recipe attribution — is kept); refuses to delete the last remaining admin.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
      409: jsonResponse(z.null(), "Would delete the last remaining admin"),
    },
  });
}
