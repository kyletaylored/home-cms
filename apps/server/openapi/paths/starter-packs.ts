import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { ApplyStarterPacksSchema, StarterPacksResultSchema } from "@home-cms/shared";
import { bearerAuth, commonErrors, jsonBody, jsonResponse } from "../common";

export function registerStarterPackPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "post",
    path: "/starter-packs",
    tags: ["Starter packs"],
    summary: "Add ready-made sets of chores, rewards, lists or recipes",
    description:
      "The packs themselves are STARTER_PACKS in @home-cms/shared. Leave out `items` to add a whole pack. " +
      "Anything the household already has under the same name is skipped, so repeating a request is safe. " +
      "Chore, reward and recipe packs need family_manager or admin; list packs need only a signed-in user.",
    security: bearerAuth,
    request: { body: jsonBody(ApplyStarterPacksSchema) },
    responses: {
      201: jsonResponse(StarterPacksResultSchema, "How many of each were created"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });
}
