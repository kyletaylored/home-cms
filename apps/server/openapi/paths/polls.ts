import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { bearerAuth, bearerOrScreen, commonErrors, conflict, errorResponse, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

const params = z.object({ id: z.string() });

export function registerPollPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/polls",
    tags: ["Polls"],
    summary: "List polls, open ones first",
    description:
      "At most 50: open ones, newest first, then the last to end. While a poll is open, only who has voted is shown, plus the signed-in person's own vote (not in kiosk mode). The " +
      "counts come when it ends.",
    security: bearerAuth,
    responses: { 200: jsonResponse(z.array(Schemas.Poll), "Polls"), 401: commonErrors[401] },
  });

  registry.registerPath({
    method: "post",
    path: "/polls",
    tags: ["Polls"],
    summary: "Start a poll (family_manager+)",
    description: "A choice is text, or `{ recipeId }` for a recipe, which gives it the recipe's name.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.CreatePoll) },
    responses: {
      201: jsonResponse(Schemas.Poll, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: errorResponse("A family member in `memberIds` or a recipe in `options` doesn't exist", "NOT_FOUND"),
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/polls/{id}",
    tags: ["Polls"],
    summary: "Delete a poll and its votes (family_manager+)",
    security: bearerAuth,
    request: { params },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/polls/{id}/close",
    tags: ["Polls"],
    summary: "End a poll now (family_manager+)",
    description: "Shows the result. A poll that has already ended stays as it is.",
    security: bearerAuth,
    request: { params },
    responses: {
      200: jsonResponse(Schemas.Poll, "The poll, with its result"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/polls/{id}/vote",
    tags: ["Polls"],
    summary: "Vote, or change a vote",
    description:
      "One vote per family member. A kitchen screen and any login but a child's can vote for whoever is in front of it; " +
      "a child's login only for that child.",
    security: bearerOrScreen,
    request: { params, body: jsonBody(Schemas.VotePoll) },
    responses: {
      200: jsonResponse(Schemas.Poll, "The poll, with the vote recorded"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: errorResponse("This person can't vote in this poll, or a child voted for someone else", "FORBIDDEN"),
      404: errorResponse("The poll or choice doesn't exist", "NOT_FOUND"),
      409: { ...conflict, description: "The poll has ended" },
    },
  });
}
