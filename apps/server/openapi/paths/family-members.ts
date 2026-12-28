import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  CreateFamilyMemberSchema,
  UpdateFamilyMemberSchema,
  CreateAvoidanceSchema,
  BulkCreateAvoidancesSchema,
  UpdateAvoidanceSchema,
  CreatePayoutRequestSchema,
} from "@home-cms/shared";
import { bearerAuth, commonErrors, jsonBody, jsonResponse, notFound, pinLocked } from "../common";
import { Schemas } from "../components";

// The shape every family-members list/create/update endpoint actually
// returns: the raw family_members row plus its avoidances joined in —
// mirrors the `{ ...member, avoidances }` spread done in each handler,
// rather than relying on FamilyMemberSchema's `avoidances` being optional.
const FamilyMemberWithAvoidancesSchema = Schemas.FamilyMember.extend({
  avoidances: z.array(Schemas.Avoidance),
});

export function registerFamilyMemberPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/family-members",
    tags: ["Family Members"],
    summary: "List all family members",
    description: "Each member includes its avoidances joined in.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(FamilyMemberWithAvoidancesSchema), "All family members"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/family-members",
    tags: ["Family Members"],
    summary: "Create a family member (family_manager or admin only)",
    security: bearerAuth,
    request: { body: jsonBody(CreateFamilyMemberSchema) },
    responses: {
      201: jsonResponse(FamilyMemberWithAvoidancesSchema, "Created — avoidances is always [] at creation"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/family-members/{id}",
    tags: ["Family Members"],
    summary: "Update a family member (family_manager or admin only)",
    description: "All fields optional — only the fields present in the body are changed.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(UpdateFamilyMemberSchema),
    },
    responses: {
      200: jsonResponse(FamilyMemberWithAvoidancesSchema, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/family-members/{id}",
    tags: ["Family Members"],
    summary: "Delete a family member (family_manager or admin only)",
    description:
      "recipes.createdByMemberId and mealRatings.ratedByMemberId referencing this member are " +
      "nulled out first (that content is kept, just unattributed) since those FKs lost their " +
      "ON DELETE action via a later ALTER TABLE migration. Any uploaded member avatar file on disk is also removed. " +
      "Someone who has a login can't be removed until an admin deletes the login (DELETE /users/{id}).",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
      409: jsonResponse(z.null(), "This family member has a login"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/family-members/{id}/avatar",
    tags: ["Family Members"],
    summary: "Upload a custom avatar photo for a family member (family_manager or admin only)",
    description:
      "Multipart upload, not JSON — form field `image` must be a JPEG/PNG/WebP file under 5MB. " +
      "Validates the file's actual magic bytes (not the browser-declared Content-Type) and derives " +
      "the saved extension from those bytes. Saved to disk next to the SQLite file under uploads/members/, " +
      "replaces any previous uploaded member avatar file, and updates family_members.avatar_url.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: {
        description: "Avatar image file",
        required: true,
        content: {
          "multipart/form-data": {
            schema: z.object({
              image: z.string().openapi({ type: "string", format: "binary" }),
            }),
          },
        },
      },
    },
    responses: {
      200: jsonResponse(z.object({ avatarUrl: z.string() }), "Uploaded"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/family-members/{id}/avatar",
    tags: ["Family Members"],
    summary: "Remove a family member's custom avatar photo (family_manager or admin only)",
    description: "Clears avatarUrl to null and removes any stored uploaded file from disk, reverting to icon/initials.",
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
    method: "get",
    path: "/family-members/{id}/avoidances",
    tags: ["Family Members"],
    summary: "List a family member's food avoidances",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.array(Schemas.Avoidance), "The member's avoidances (empty array if none or if id doesn't exist)"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/family-members/{id}/avoidances",
    tags: ["Family Members"],
    summary: "Add a food avoidance to a family member (family_manager or admin only)",
    description:
      "Links to a catalog ingredient (`catalogId`), an ingredient group (`groupId`), or (for legacy callers) " +
      "free text (`avoidanceValue`). Linked entries upsert by (memberId, catalogId) or (memberId, groupId) — " +
      "updating an existing link returns 200 instead of duplicating.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(CreateAvoidanceSchema),
    },
    responses: {
      200: jsonResponse(Schemas.Avoidance, "Updated existing linked avoidance"),
      201: jsonResponse(Schemas.Avoidance, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/family-members/{id}/avoidances/bulk",
    tags: ["Family Members"],
    summary: "Add or update multiple food avoidances at once (family_manager or admin only)",
    description:
      "Saves several linked catalog ingredients and/or ingredient groups for a family member in one request, " +
      "each with its own severity (`avoid` or `dislike`). Existing links for the same member are updated in place.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(BulkCreateAvoidancesSchema),
    },
    responses: {
      201: jsonResponse(z.array(Schemas.Avoidance), "Saved avoidances"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/family-members/{id}/avoidances/{avoidanceId}",
    tags: ["Family Members"],
    summary: "Update a family member's food avoidance (family_manager or admin only)",
    description:
      "Updates severity or reason, or converts a legacy unmatched text avoidance to link to a `catalogId` " +
      "or `groupId`. If the member already has an avoidance for the target, merges them without downgrading `avoid` to `dislike`.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string(), avoidanceId: z.string() }),
      body: jsonBody(UpdateAvoidanceSchema),
    },
    responses: {
      200: jsonResponse(Schemas.Avoidance, "Updated avoidance"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/family-members/{id}/avoidances/{avoidanceId}",
    tags: ["Family Members"],
    summary: "Remove a family member's food avoidance (family_manager or admin only)",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string(), avoidanceId: z.string() }),
    },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/family-members/{id}/balance",
    tags: ["Family Members"],
    summary: "Get a family member's computed reward balance",
    description:
      "Points and currency balances are never stored — computed live as the sum of chore-completion " +
      "reward amounts plus bank transactions (redemptions/payouts/corrections) for the member. A child's login can only read their own.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(Schemas.MemberBalance, "Computed balance"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/family-members/{id}/payout",
    tags: ["Family Members"],
    summary: "Record a manual payout or balance correction (PIN-gated)",
    description:
      "Records a manual bank transaction — the offline-cash-payout case (hand the kid cash, then " +
      "zero out their currency balance) and admin corrections. Requires the household's shared Kids " +
      "Mode PIN in the body (see POST /auth/verify-pin, POST /settings/kids-pin), same as reward " +
      "redemption — this is the spend side of the bank, not the earn side. `amount` is signed: " +
      "negative records as transactionType \"payout\", positive as \"adjustment\". The body's " +
      "`memberId` must match the `{id}` path segment.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(CreatePayoutRequestSchema),
    },
    responses: {
      201: jsonResponse(Schemas.BankTransaction, "Recorded transaction"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: jsonResponse(z.null(), "Incorrect PIN"),
      404: notFound,
      429: pinLocked,
    },
  });
}
