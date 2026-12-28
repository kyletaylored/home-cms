import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  CreateChoreSchema,
  UpdateChoreSchema,
  CreateChoreAssignmentSchema,
  UpdateChoreAssignmentSchema,
  CreateChoreCompletionSchema,
  CreateRewardSchema,
  UpdateRewardSchema,
  RedeemRewardRequestSchema,
} from "@home-cms/shared";
import {
  bearerAuth,
  bearerOrScreen,
  commonErrors,
  errorResponse,
  jsonBody,
  jsonResponse,
  notFound,
  pinLocked,
} from "../common";
import { Schemas } from "../components";

// GET /api/chores and GET /api/chores/{id} join each chore's assignments
// inline (route handlers parse `recurrenceDays` back out of its JSON-stored
// column) — mirror that joined shape here rather than the bare
// Schemas.Chore, which only carries `assignments` as an optional field.
const ChoreWithAssignmentsSchema = Schemas.Chore.extend({
  assignments: z.array(Schemas.ChoreAssignment),
});

export function registerChoreAndRewardPaths(registry: OpenAPIRegistry) {
  // ---------------------------------------------------------------------
  // Chores
  // ---------------------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/chores",
    tags: ["Chores"],
    summary: "List all chores, each with its assignments joined in",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(ChoreWithAssignmentsSchema), "All chores"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/chores",
    tags: ["Chores"],
    summary: "Create a chore (family_manager or admin only)",
    description:
      "Must offer at least one of pointsValue/currencyValueCents (enforced by CreateChoreSchema's " +
      "refinement). Attributed to the creating user's family_members row, not the users row.",
    security: bearerAuth,
    request: { body: jsonBody(CreateChoreSchema) },
    responses: {
      201: jsonResponse(ChoreWithAssignmentsSchema, "Created, with an empty assignments array"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/chores/{id}",
    tags: ["Chores"],
    summary: "Get a single chore with its assignments",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(ChoreWithAssignmentsSchema, "The chore"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/chores/{id}",
    tags: ["Chores"],
    summary: "Update a chore (family_manager or admin only)",
    description:
      "Partial update. The route re-validates that the merged result (existing values overlaid with " +
      "the patch) still offers at least one of pointsValue/currencyValueCents, since UpdateChoreSchema " +
      "allows both to be omitted or nulled independently.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(UpdateChoreSchema),
    },
    responses: {
      200: jsonResponse(Schemas.Chore, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/chores/{id}",
    tags: ["Chores"],
    summary: "Delete a chore (family_manager or admin only)",
    description:
      "chore_assignments and chore_completions cascade at the DB level — verified against a test DB, " +
      "no manual cleanup needed.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/chores/{id}/assignments",
    tags: ["Chores"],
    summary: "List a chore's assignments",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.array(Schemas.ChoreAssignment), "This chore's assignments"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/chores/{id}/assignments",
    tags: ["Chores"],
    summary: "Assign a chore to a family member (family_manager or admin only)",
    description: "One assignment per (chore, member) pair — assigning the same member twice conflicts.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(CreateChoreAssignmentSchema),
    },
    responses: {
      201: jsonResponse(Schemas.ChoreAssignment, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: jsonResponse(z.null(), "Chore not found"),
      409: jsonResponse(
        z.null(),
        "This chore is already assigned to that member — update the existing assignment instead",
      ),
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/chores/{id}/assignments/{assignmentId}",
    tags: ["Chores"],
    summary: "Update a chore assignment's schedule (family_manager or admin only)",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string(), assignmentId: z.string() }),
      body: jsonBody(UpdateChoreAssignmentSchema),
    },
    responses: {
      200: jsonResponse(Schemas.ChoreAssignment, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/chores/{id}/assignments/{assignmentId}",
    tags: ["Chores"],
    summary: "Remove a chore assignment (family_manager or admin only)",
    security: bearerAuth,
    request: { params: z.object({ id: z.string(), assignmentId: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/chores/{id}/complete",
    tags: ["Chores"],
    summary: "Log a chore completion",
    description:
      "Self-service, same auth tier as meal_ratings/kids_picks — any authenticated household session " +
      "(including the shared kiosk display) can log a completion, no PIN required. Only spending the " +
      "resulting reward (redeem/payout) is PIN-gated. The chore must be active. The reward earned " +
      "(rewardType/rewardAmount) is computed server-side via resolveReward(chore, member) and recorded " +
      "on the completion row — it is NOT a bank_transactions entry; earned rewards accrue as a computed " +
      "balance (see GET /family-members/{id}/balance) rather than being posted as a transaction." +
      " A completion from a paired kitchen screen is recorded for `memberId`, like any other. A screen or a child's login can " +
      "only complete a chore that is that member's or anyone's, due today and not done yet. For a child, `memberId` has to be " +
      "their own, and `completedOn` is ignored.",
    security: bearerOrScreen,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(CreateChoreCompletionSchema),
    },
    responses: {
      201: jsonResponse(Schemas.ChoreCompletion, "Completion logged"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: jsonResponse(z.null(), "Chore not found, or memberId doesn't reference an existing family member"),
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/chores/{id}/completions/{completionId}",
    tags: ["Chores"],
    summary: "Undo a chore completion",
    description:
      "Deletes a chore_completions row and cleans up any notifications emitted for it (sourceType: " +
      "\"chore_completion\", sourceId: completionId) in one transaction. Because balances are always " +
      "computed live from chore_completions + bank_transactions, removing the row automatically " +
      "reverses either points or currency earned. family_manager and admin can undo any completion; " +
      "a household_member can undo their own completion or one belonging to a non-login family " +
      "member (shared kiosk profile), but gets 403 for another login-linked member's completion or " +
      "an orphaned completion." +
      " A paired kitchen screen can undo only for members without a login.",
    security: bearerOrScreen,
    request: {
      params: z.object({ id: z.string(), completionId: z.string() }),
    },
    responses: {
      200: jsonResponse(z.object({}), "Completion undone"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/chores/{id}/skip-turn",
    tags: ["Chores"],
    summary: "Skip the current turn on a rotating chore (family_manager or admin only)",
    description:
      "Advances rotationIndex by 1 without recording a completion or awarding points/cash. " +
      "Returns the updated rotationIndex and resolved currentTurnMemberId.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: jsonResponse(Schemas.SkipTurnResponse, "Turn skipped"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/chores/board",
    tags: ["Chores"],
    summary: "Get the computed \"due today\" chore board",
    description:
      "Mobile has no server-side rendering of its own, so this gives it the same due-today + " +
      "completion-status computation the web page gets for free as a Server Component (getChoreBoard()). " +
      "No query params — always computed for today's date server-side. Returns one board item per " +
      "(chore, assignment) pair; unassigned chores appear once with memberId: null as an open \"Anyone\" " +
      "pool. Also returns the full family_members list alongside, since the board UI needs to render " +
      "member names/avatars without a second round trip.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(
        z.object({
          items: z.array(Schemas.ChoreBoardItem),
          members: z.array(Schemas.FamilyMember),
        }),
        "Today's chore board plus the family roster",
      ),
      401: commonErrors[401],
    },
  });

  // ---------------------------------------------------------------------
  // Rewards
  // ---------------------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/rewards",
    tags: ["Rewards"],
    summary: "List the redeemable reward catalog",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.Reward), "All rewards"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/rewards",
    tags: ["Rewards"],
    summary: "Create a reward (family_manager or admin only)",
    description: "Attributed to the creating user's family_members row, not the users row.",
    security: bearerAuth,
    request: { body: jsonBody(CreateRewardSchema) },
    responses: {
      201: jsonResponse(Schemas.Reward, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/rewards/{id}",
    tags: ["Rewards"],
    summary: "Get a single reward",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(Schemas.Reward, "The reward"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/rewards/{id}",
    tags: ["Rewards"],
    summary: "Update a reward (family_manager or admin only)",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(UpdateRewardSchema),
    },
    responses: {
      200: jsonResponse(Schemas.Reward, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/rewards/{id}",
    tags: ["Rewards"],
    summary: "Delete a reward (family_manager or admin only)",
    description:
      "bank_transactions.reward_id sets null on delete (fresh CREATE TABLE, verified against a test " +
      "DB) — past redemptions keep their transaction record, they just lose the link to a reward that " +
      "no longer exists.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/rewards/{id}/redeem",
    tags: ["Rewards"],
    summary: "Redeem a reward from a family member's balance",
    description:
      "Always PIN-gated (checkKidsModePin against the household's shared Kids Mode PIN, set via " +
      "POST /settings/kids-pin) — even a points-only reward still needs a parent to actually hand over " +
      "the treat/movie night, unlike POST /chores/{id}/complete which is self-service. " +
      "The PIN is checked right after the body is validated and before the reward or member is looked " +
      "up, so a wrong PIN always returns 403, even for a reward id that doesn't exist or is retired. " +
      "The reward must " +
      "be active, and the target member's computed balance (GET /family-members/{id}/balance) in the " +
      "reward's costType currency must cover its cost. On success, inserts a negative-amount " +
      "bank_transactions row (transactionType: \"redemption\", linked to this reward and the recording " +
      "user's family_members id) — this is the side effect that actually debits the member's balance, " +
      "since balances are always a computed aggregate over bank_transactions + chore_completions, never " +
      "stored directly." +
      " On a paired kitchen screen, `recordedByMemberId` is null.",
    security: bearerOrScreen,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(RedeemRewardRequestSchema),
    },
    responses: {
      201: jsonResponse(Schemas.BankTransaction, "Redemption recorded"),
      400: errorResponse(
        "Body failed validation, the reward is retired, or the member's balance doesn't cover the cost",
      ),
      401: commonErrors[401],
      403: errorResponse("Incorrect PIN (checked before any reward or member lookup)", "FORBIDDEN"),
      404: errorResponse("Reward not found, or memberId doesn't reference an existing family member", "NOT_FOUND"),
      429: pinLocked,
    },
  });
}
