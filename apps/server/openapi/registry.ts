import { OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { childMayCall } from "../src/lib/auth/child-calls";
import { commonErrors, registry } from "./common";
import { fixNullableRefs } from "./nullable-refs";
import "./components";

import { registerAuthPaths } from "./paths/auth";
import { registerFamilyMemberPaths } from "./paths/family-members";
import { registerRecipePaths } from "./paths/recipes";
import { registerMealPlanPaths } from "./paths/meal-plans";
import { registerChoreAndRewardPaths } from "./paths/chores-rewards";
import { registerCalendarAndTaskPaths } from "./paths/calendar-tasks";
import { registerMiscPaths } from "./paths/misc";
import { registerDashboardPaths } from "./paths/dashboard";
import { registerNotificationPaths } from "./paths/notifications";
import { registerStarterPackPaths } from "./paths/starter-packs";
import { registerJobPaths } from "./paths/jobs";
import { registerBackupPaths } from "./paths/backups";
import { registerUpdatePaths } from "./paths/updates";
import { registerDevicePaths } from "./paths/devices";
import { registerAssistantPaths } from "./paths/assistants";
import { registerPhotoPaths } from "./paths/photos";
import { registerPollPaths } from "./paths/polls";

registerAuthPaths(registry);
registerFamilyMemberPaths(registry);
registerRecipePaths(registry);
registerMealPlanPaths(registry);
registerChoreAndRewardPaths(registry);
registerCalendarAndTaskPaths(registry);
registerMiscPaths(registry);
registerDashboardPaths(registry);
registerNotificationPaths(registry);
registerStarterPackPaths(registry);
registerJobPaths(registry);
registerBackupPaths(registry);
registerUpdatePaths(registry);
registerDevicePaths(registry);
registerAssistantPaths(registry);
registerPollPaths(registry);
registerPhotoPaths(registry);

// requireAuth answers 403 to a child's login on every route that isn't on its list.
function addChildRefusals() {
  for (const definition of registry.definitions) {
    if (definition.type !== "route") continue;
    const { method, path, security, responses } = definition.route;
    if (!security?.some((scheme) => "bearerAuth" in scheme) || responses[403]) continue;
    if (!childMayCall(method.toUpperCase(), `/api${path}`)) responses[403] = commonErrors[403];
  }
}
addChildRefusals();

/** `GET /chores/{id}/assignments` is getChoresByIdAssignments. Taken from the address, so it never changes on its own. */
function addOperationIds() {
  const word = (text: string) =>
    text.split(/[^A-Za-z0-9]+/).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
  for (const definition of registry.definitions) {
    if (definition.type !== "route") continue;
    const { route } = definition;
    const segments = route.path.split("/").map((part) => (part.startsWith("{") ? `By${word(part)}` : word(part)));
    route.operationId = route.method + segments.join("");
  }
}
addOperationIds();

export function generateOpenApiDocument() {
  const generator = new OpenApiGeneratorV31(registry.definitions);
  const document = generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Home CMS API",
      version: "0.0.1",
      description:
        "REST API for Home CMS, a self-hosted family-hub CMS (meal planning, chores, rewards, " +
        "calendar, shopping lists). This spec is the authoritative source of truth for the API — " +
        "see apps/server/AGENTS.md for the policy on keeping it in sync with route handlers.",
    },
    servers: [{ url: "/api", description: "Same-origin, relative to the deployed server" }],
  });
  return fixNullableRefs(document);
}
