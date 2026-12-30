import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { SaveDashboardLayoutRequestSchema } from "@home-cms/shared";
import { bearerAuth, commonErrors, jsonBody, jsonResponse, notFound } from "../common";

const DashboardWidgetSchema = z.object({
  id: z.string(),
  widgetDefinitionId: z.string(),
  label: z.string(),
  sortOrder: z.number().int(),
  gridX: z.number().int().nullable(),
  gridY: z.number().int().nullable(),
  widthCols: z.number().int().nullable(),
  heightRows: z.number().int().nullable(),
  configJson: z.string().nullable(),
});
const DashboardCatalogEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  defaultWidthCols: z.number().int(),
  defaultHeightRows: z.number().int(),
});
const DashboardLayoutResponseSchema = z.object({
  layoutId: z.string().optional(),
  widgets: z.array(DashboardWidgetSchema),
  catalog: z.array(DashboardCatalogEntrySchema),
});

const ForecastSchema = z.object({
  temperatureC: z.number(),
  weatherCode: z.number().int(),
  isDay: z.boolean(),
});

const DashboardWidgetLayoutEntrySchema = z.object({
  id: z.string(),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});
const ReorderRequestSchema = z.object({
  layout: z.array(DashboardWidgetLayoutEntrySchema).min(1),
});

const AddWidgetRequestSchema = z.object({
  widgetDefinitionId: z.string().min(1),
});

const AddWidgetResponseSchema = z.object({
  id: z.string(),
  layoutId: z.string(),
  widgetDefinitionId: z.string(),
  sortOrder: z.number().int(),
  gridX: z.number().int(),
  gridY: z.number().int(),
  widthCols: z.number().int(),
  heightRows: z.number().int(),
  label: z.string(),
});

const UpdateWidgetConfigRequestSchema = z.object({
  configJson: z.string().nullable(),
});
const UpdateWidgetConfigResponseSchema = z.object({
  id: z.string(),
  configJson: z.string().nullable(),
});

export function registerDashboardPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/dashboard/layout",
    tags: ["Dashboard"],
    summary: "Get the signed-in member's dashboard layout",
    description:
      "Resolves the signed-in user's linked family_members row and returns its dashboard_layouts " +
      "row (auto-provisioned at server boot for every login-linked member, see " +
      "lib/dashboard/provisionDefaultLayout.ts) with widgets ordered by sortOrder, plus the full " +
      "widget catalog so the client can compute which widget types aren't on the layout yet (for " +
      "the \"Add widget\" picker). Returns an empty widgets array (no layoutId) if the account has " +
      "no linked family member or no layout yet, rather than 404ing.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(DashboardLayoutResponseSchema, "The member's dashboard layout"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/dashboard/layout",
    tags: ["Dashboard"],
    summary: "Save the signed-in member's whole dashboard",
    description:
      "Replaces the dashboard with the widgets in the body, all or nothing. The grid has four columns; x and y count " +
      "from 0. The order of the array is the order in which a phone stacks the widgets. Each widget type can be " +
      "there once. A type that was already there keeps its id and configJson; one that is left out is removed, with its " +
      "configJson. Creates the layout if the member has none yet.",
    security: bearerAuth,
    request: {
      body: jsonBody(SaveDashboardLayoutRequestSchema),
    },
    responses: {
      200: jsonResponse(
        z.object({ layoutId: z.string(), widgets: z.array(DashboardWidgetSchema.omit({ label: true })) }),
        "The saved dashboard",
      ),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/dashboard/weather",
    tags: ["Dashboard"],
    summary: "Get the current forecast for the household's configured location",
    description:
      "Backs the weather widget. The household_location setting is a US ZIP code, geocoded to " +
      "lat/lon via Zippopotam.us (no key, cached ~24h) before being passed to Open-Meteo (no key, " +
      "cached ~20min) for the actual forecast. Returns null, not an error, when no location has " +
      "been configured in Settings yet, or when an upstream fetch fails and there's no cached " +
      "value to fall back to.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(ForecastSchema.nullable(), "Current forecast, or null if unavailable"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/dashboard/layout/reorder",
    tags: ["Dashboard"],
    summary: "Persist the signed-in member's dashboard grid layout",
    description:
      "Persists a react-grid-layout drag/resize — gridX/gridY/widthCols/heightRows are the real " +
      "positioning signal; sortOrder, the order on a phone, is reset to follow the grid (y * 1000 + x). " +
      "The web app uses PUT /dashboard/layout, which keeps an order of its own. layout must cover the complete set of widget ids already on " +
      "the member's layout — a partial list, or any id not belonging to the member's layout, " +
      "rejects the whole request rather than applying it partially.",
    security: bearerAuth,
    request: {
      body: jsonBody(ReorderRequestSchema),
    },
    responses: {
      200: jsonResponse(z.object({}), "Reorder applied"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/dashboard/layout/widgets",
    tags: ["Dashboard"],
    summary: "Add a widget to the signed-in member's dashboard",
    description:
      "Lazily creates the member's dashboard_layouts row on first add if one doesn't exist yet " +
      "(see lib/dashboard/layoutHelpers.ts's ensureLayoutId). Rejects widgetDefinitionId values " +
      "that don't exist in the catalog, and rejects adding a widget type already on the layout — " +
      "each widget type can appear at most once per layout in v1.",
    security: bearerAuth,
    request: {
      body: jsonBody(AddWidgetRequestSchema),
    },
    responses: {
      201: jsonResponse(AddWidgetResponseSchema, "The newly added widget row"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/dashboard/layout/widgets/{id}",
    tags: ["Dashboard"],
    summary: "Set a widget instance's config",
    description:
      "Sets configJson on a single widget instance — e.g. the list_preview widget's { listId }. " +
      "Each widget type owns its own config shape; this route is a passthrough, not a per-type " +
      "validator. Same ownership check as DELETE on this route: 404s for both \"doesn't exist\" " +
      "and \"belongs to someone else\".",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(UpdateWidgetConfigRequestSchema),
    },
    responses: {
      200: jsonResponse(UpdateWidgetConfigResponseSchema, "Config updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/dashboard/layout/widgets/{id}",
    tags: ["Dashboard"],
    summary: "Remove a widget from the signed-in member's dashboard",
    description:
      "Verifies the widget row belongs to a dashboard_layouts row owned by the signed-in member " +
      "before deleting, so one member can't delete another household member's widget by guessing " +
      "its id — returns 404 (not 403) for both \"doesn't exist\" and \"belongs to someone else\" " +
      "to avoid confirming which ids are valid.",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: jsonResponse(z.object({}), "Widget removed"),
      401: commonErrors[401],
      404: notFound,
    },
  });
}
