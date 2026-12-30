import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { CalendarSyncSettingsRequestSchema, HouseholdSchema } from "@home-cms/shared";
import {
  bearerAuth,
  bearerOrScreen,
  commonErrors,
  jsonBody,
  jsonResponse,
  errorResponse,
  notFound,
} from "../common";
import { Schemas } from "../components";

// Local request schemas for handlers that validate with an ad-hoc Zod
// object inline in the route file rather than a schema exported from
// @home-cms/shared.
const GoogleOAuthRequestSchema = z.object({
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
});
const KidsPinRequestSchema = z.object({
  pin: z.string().min(4).max(6).regex(/^\d+$/),
});
const FactoryResetRequestSchema = z.object({
  mode: z.enum(["data-only", "full"]),
  confirm: z.literal("RESET"),
});

// Shapes constructed by hand in the route handler rather than re-queried
// from the DB after insert, so they only carry the fields actually
// assigned before the row is written (missing columns get their DB
// defaults, e.g. `active`/`createdAt`/`checked`, but those defaults aren't
// reflected in the JSON the client gets back on create).
const CreatedListSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string().nullable(),
  createdByMemberId: z.string().nullable(),
  items: z.array(Schemas.ListItem),
});
const CreatedListItemSchema = z.object({
  id: z.string(),
  listId: z.string(),
  label: z.string(),
  sortOrder: z.number(),
  addedByMemberId: z.string().nullable(),
});

// AI-generation responses always carry the raw Gemini text back alongside
// the parsed result (even the 422 "we couldn't parse it" case) so the
// client can show/edit the raw text if validation against the expected
// shape failed.
const GeneratedRecipeResultSchema = z.object({
  recipe: z.object({
    name: z.string(),
    description: z.string(),
    instructions: z.string(),
    servings: z.number(),
    prepMinutes: z.number(),
    cookMinutes: z.number(),
    complexity: z.number(),
    kidFriendly: z.number(),
    cuisine: z.string(),
    foodGroups: z.array(z.string()),
    tags: z.array(z.string()),
    source: z.literal("ai"),
    ingredients: z.array(
      z.object({
        name: z.string(),
        quantity: z.string(),
        category: z.string(),
        optional: z.boolean(),
        catalogMatch: z.unknown().nullable(),
      }),
    ),
  }),
  raw: z.string(),
});
const AiParseFailureSchema = z.object({ raw: z.string() });

const DigitizedEventResultSchema = z.object({
  event: Schemas.DigitizedEvent,
  raw: z.string(),
});

export function registerMiscPaths(registry: OpenAPIRegistry) {
  // ---- Health ----------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/health",
    tags: ["Health"],
    summary: "Liveness/readiness check",
    description: "No auth required — used by container health checks and uptime monitors.",
    responses: {
      200: jsonResponse(
        z.object({ status: z.string().openapi({ example: "ok" }), version: z.string() }),
        "Service is up",
      ),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/household",
    tags: ["Settings"],
    summary: "Household details every signed-in person's app needs",
    description:
      "Any signed-in person, whatever their role. Work out \"today\" and the current week in `timeZone`, not in " +
      "UTC or the device's own zone. `UTC` when no zone is saved. " +
      "`currency` is the ISO 4217 code for every amount of money, `USD` when none is saved. " +
      "`theme` is the look an admin picked in Settings, the standard one when none is saved.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(HouseholdSchema, "Household details"),
      401: commonErrors[401],
    },
  });

  // ---- Auth (Google OAuth redirect handler) -----------------------------

  registry.registerPath({
    method: "get",
    path: "/google-auth/{nextauth}",
    tags: ["Auth"],
    summary: "NextAuth Google OAuth redirect/callback handler",
    description:
      "Catch-all route delegating to NextAuth's internal handler for the `google-calendar` and " +
      "`google-login` providers (sign-in kickoff, OAuth callback, CSRF/session endpoints, etc). " +
      "This isn't a conventional JSON API — NextAuth issues redirects (302) to Google or back into " +
      "the app, and sets/reads its own session cookies. No auth token is required (this *is* part " +
      "of how a session gets established), and there's no meaningful request/response schema to " +
      "model beyond \"NextAuth handled it.\" `{nextauth}` covers paths like `signin/google-login`, " +
      "`callback/google-calendar`, `csrf`, `session`, etc.",
      request: { params: z.object({ nextauth: z.string() }) },
      responses: {
        200: { description: "NextAuth-handled response (often a redirect in practice)" },
      },
  });

  registry.registerPath({
    method: "post",
    path: "/google-auth/{nextauth}",
    tags: ["Auth"],
    summary: "NextAuth Google OAuth redirect/callback handler (POST variant)",
    description:
      "Same catch-all handler as GET /google-auth/{nextauth} — used by NextAuth for e.g. the " +
      "sign-in POST that kicks off the Google OAuth redirect.",
    request: { params: z.object({ nextauth: z.string() }) },
    responses: {
      200: { description: "NextAuth-handled response (often a redirect in practice)" },
    },
  });

  // ---- AI ----------------------------------------------------------------

  registry.registerPath({
    method: "post",
    path: "/ai/generate",
    tags: ["AI"],
    summary: "Generate a recipe from a natural-language prompt via Gemini",
    description:
      "Calls Gemini with a built prompt (incorporating constraints/cuisine/excluded recipe names), " +
      "then tries to parse+validate its response as a GeneratedRecipe. Each generated ingredient is " +
      "matched (best-effort, LIKE query) against the household's ingredient catalog. This only " +
      "returns the candidate recipe for review — saving it is a separate POST /recipes call.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.GenerateRecipeRequest) },
    responses: {
      200: jsonResponse(GeneratedRecipeResultSchema, "Generated and validated recipe, plus the raw Gemini text"),
      400: errorResponse(
        "Validation failed (VALIDATION_ERROR), or no AI provider is configured or the " +
          "provider request failed or returned no text (AI_NOT_CONFIGURED — see POST /settings/gemini-key)",
      ),
      401: commonErrors[401],
      422: jsonResponse(
        AiParseFailureSchema,
        "Gemini responded, but its output wasn't valid JSON or didn't match the expected recipe " +
          "shape (AI_PARSE_FAILED) — `data.raw` carries Gemini's raw text so the client can show it",
      ),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/ai/digitize-event",
    tags: ["AI"],
    summary: "Extract a calendar event from a photo and/or pasted text via Gemini",
    description:
      "Accepts free text, a base64 image, or both, and asks Gemini to extract a structured event " +
      "for an editable confirm step — like /ai/generate, this doesn't create anything itself; the " +
      "client is responsible for the follow-up POST /calendar-events once the user confirms.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.DigitizeEventRequest) },
    responses: {
      200: jsonResponse(DigitizedEventResultSchema, "Extracted event, plus the raw Gemini text"),
      400: errorResponse(
        "Validation failed (VALIDATION_ERROR — e.g. neither text nor an image was provided), or " +
          "no AI provider is configured or the provider request failed or returned no text " +
          "(AI_NOT_CONFIGURED)",
      ),
      401: commonErrors[401],
      422: jsonResponse(
        AiParseFailureSchema,
        "Gemini responded, but its output wasn't valid JSON or didn't match the expected event " +
          "shape (AI_PARSE_FAILED)",
      ),
    },
  });

  // ---- Images --------------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/images/search",
    tags: ["Images"],
    summary: "Search stock photos via Pexels",
    description: "Used for recipe/event imagery when there's no uploaded photo.",
    security: bearerAuth,
    request: { query: z.object({ query: z.string() }) },
    responses: {
      200: jsonResponse(z.array(Schemas.PexelsPhoto), "Matching photos"),
      400: errorResponse(
        "`query` param missing (VALIDATION_ERROR), or no Pexels API key is configured / the " +
          "Pexels request failed (IMAGES_NOT_CONFIGURED)",
      ),
      401: commonErrors[401],
    },
  });

  // ---- Lists -----------------------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/lists",
    tags: ["Lists"],
    summary: "List all active shopping/todo-style lists, with their items",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.List), "All active lists, each with its items array"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/lists",
    tags: ["Lists"],
    summary: "Create a new list",
    description: "Attributed to the authenticated user's linked family_members row, if any.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.CreateList) },
    responses: {
      201: jsonResponse(CreatedListSchema, "Created (starts with an empty items array)"),
      400: commonErrors[400],
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/lists/{id}",
    tags: ["Lists"],
    summary: "Get a single list with its items",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(Schemas.List, "The list"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/lists/{id}",
    tags: ["Lists"],
    summary: "Update a list (rename, change icon, archive via active)",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(Schemas.UpdateList),
    },
    responses: {
      200: jsonResponse(Schemas.List, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/lists/{id}",
    tags: ["Lists"],
    summary: "Delete a list",
    description: "list_items cascades at the DB level — no separate item cleanup needed.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/lists/{id}/items",
    tags: ["Lists"],
    summary: "Add an item to a list",
    description:
      "Attributed to the authenticated user's linked family_members row, if any; sortOrder is " +
      "appended (current item count).",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(Schemas.CreateListItem),
    },
    responses: {
      201: jsonResponse(CreatedListItemSchema, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: errorResponse("List not found", "NOT_FOUND"),
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/lists/{id}/items/{itemId}",
    tags: ["Lists"],
    summary: "Update a list item (label, checked, sortOrder)",
    description: "A kitchen screen or a child's login can only send `checked`.",
    security: bearerOrScreen,
    request: {
      params: z.object({ id: z.string(), itemId: z.string() }),
      body: jsonBody(Schemas.UpdateListItem),
    },
    responses: {
      200: jsonResponse(Schemas.ListItem, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: errorResponse("Item not found (wrong id/itemId pair, or doesn't belong to that list)", "NOT_FOUND"),
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/lists/{id}/items/{itemId}",
    tags: ["Lists"],
    summary: "Delete a list item",
    description: "A child's login can only delete items they added.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string(), itemId: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: commonErrors[403],
      404: errorResponse("Item not found (wrong id/itemId pair, or doesn't belong to that list)", "NOT_FOUND"),
    },
  });

  // ---- Profile -----------------------------------------------------------

  registry.registerPath({
    method: "post",
    path: "/profile/avatar",
    tags: ["Profile"],
    summary: "Upload a custom profile avatar",
    description:
      "Multipart upload, not JSON — form field `image` must be a JPEG/PNG/WebP file under 5MB. " +
      "Validates the file's actual magic bytes (not the browser-declared Content-Type) and derives " +
      "the saved extension from those bytes. Saved to disk next to the SQLite file (not /public) " +
      "and the user's `avatarUrl` column is updated to point at it.",
    security: bearerAuth,
    request: {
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
      400: errorResponse(
        "No `image` file provided, file bytes are not a supported JPEG/PNG/WebP image, or the file " +
          "exceeds 5MB (all VALIDATION_ERROR)",
      ),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/profile/avatar",
    tags: ["Profile"],
    summary: "Remove the custom avatar, reverting to the Gravatar/initials fallback",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({}), "Reverted"),
      401: commonErrors[401],
    },
  });

  // ---- Uploads (public, no auth) -----------------------------------------

  registry.registerPath({
    method: "get",
    path: "/uploads/avatars/{filename}",
    tags: ["Uploads"],
    summary: "Fetch an uploaded avatar image",
    description:
      "Publicly readable, like a Gravatar URL — profile photos aren't sensitive data, and " +
      "mobile's <Image>/web's <Avatar> can't attach the app's auth cookie/header to a plain image " +
      "request anyway. No Authorization header required. Content-Type is derived from the file's " +
      "magic bytes with `X-Content-Type-Options: nosniff`; non-image files return 404.",
    request: { params: z.object({ filename: z.string() }) },
    responses: {
      200: {
        description: "The image bytes, served with a long-lived Cache-Control (immutable)",
        content: { "image/*": { schema: { type: "string", format: "binary" } } },
      },
      404: { description: "No such valid image file — plain-text \"Not found\" body, not the JSON envelope" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/uploads/members/{filename}",
    tags: ["Uploads"],
    summary: "Fetch an uploaded family member avatar image",
    description:
      "Publicly readable, like profile avatars — household member photos aren't sensitive data, and " +
      "mobile's <Image>/web's <img> can't attach the app's auth cookie/header to a plain image " +
      "request anyway. No Authorization header required. Content-Type is derived from the file's " +
      "magic bytes with `X-Content-Type-Options: nosniff`; non-image files return 404.",
    request: { params: z.object({ filename: z.string() }) },
    responses: {
      200: {
        description: "The image bytes, served with a long-lived Cache-Control (immutable)",
        content: { "image/*": { schema: { type: "string", format: "binary" } } },
      },
      404: { description: "No such valid image file — plain-text \"Not found\" body, not the JSON envelope" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/uploads/recipes/{filename}",
    tags: ["Uploads"],
    summary: "Fetch an uploaded recipe/meal photo",
    description:
      "Publicly readable, like the Pexels URLs a recipe image can also point to — these are meal " +
      "photos, not sensitive data. No Authorization header required. Content-Type is derived from " +
      "the file's magic bytes with `X-Content-Type-Options: nosniff`; non-image files return 404.",
    request: { params: z.object({ filename: z.string() }) },
    responses: {
      200: {
        description: "The image bytes, served with a long-lived Cache-Control (immutable)",
        content: { "image/*": { schema: { type: "string", format: "binary" } } },
      },
      404: { description: "No such valid image file — plain-text \"Not found\" body, not the JSON envelope" },
    },
  });

  // ---- Settings (admin only) ---------------------------------------------

  registry.registerPath({
    method: "get",
    path: "/settings",
    tags: ["Settings"],
    summary: "Get all non-sensitive settings (admin only)",
    description:
      "Filters out every sensitive key: any key ending in `_encrypted`, `_iv` or `_hash` (the kids-mode " +
      "PIN hash and all encrypted key material: AI providers, Pexels, Google OAuth, SMTP password) " +
      "before returning — those are only ever exposed indirectly, e.g. as a boolean \"is it set\" " +
      "via the dedicated key-management endpoints below.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.record(z.string(), z.string()), "key -> value map of non-sensitive settings"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/settings",
    tags: ["Settings"],
    summary: "Update non-sensitive settings (admin only)",
    description:
      "Rejects (400, VALIDATION_ERROR) any attempt to set a sensitive key (ending in `_encrypted`, " +
      "`_iv` or `_hash`) through this generic " +
      "endpoint — those have their own POST/DELETE endpoints (gemini-key, openai-key, anthropic-key, " +
      "pexels-key, google-oauth, smtp, kids-pin) so they can be encrypted/hashed rather than stored as plain text. Also 400 when `household_timezone` is not a " +
      "valid IANA time zone name, when `custom_code` is longer than 50,000 characters, or when `theme` is not JSON like `{\"surface\":\"warm\",\"accent\":\"#095c34\",\"corners\":\"soft\",\"mode\":\"auto\"}`. `custom_code` is HTML, scripts " +
      "included, that the web app adds to its pages for everyone in the household. A new `household_timezone` also moves synced " +
      "calendar events to that clock, so it is refused with 409 while a calendar sync runs.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.UpdateSettings) },
    responses: {
      200: jsonResponse(z.record(z.string(), z.string()), "Updated key -> value map of non-sensitive settings"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      409: errorResponse("CONFLICT: the time zone can't change while the calendar syncs"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/gemini-key",
    tags: ["Settings"],
    summary: "Set the household's Gemini API key (admin only)",
    description:
      "Validates the key against the Gemini API before storing it AES-256-GCM-encrypted; the raw " +
      "key is never echoed back or logged, only whether it validated.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.GeminiKeyRequest) },
    responses: {
      200: jsonResponse(z.object({ valid: z.boolean() }), "`valid: false` if the key failed validation (not an error) — otherwise stored"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/settings/gemini-key",
    tags: ["Settings"],
    summary: "Clear the household's Gemini API key (admin only)",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({}), "Cleared"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/openai-key",
    tags: ["Settings"],
    summary: "Set the household's OpenAI API key (admin only)",
    description:
      "Validates the key against the OpenAI API before storing it AES-256-GCM-encrypted, mirroring " +
      "the Gemini key endpoint exactly. The raw key is never echoed back or logged.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.OpenAIKeyRequest) },
    responses: {
      200: jsonResponse(z.object({ valid: z.boolean() }), "`valid: false` if the key failed validation (not an error) — otherwise stored"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/settings/openai-key",
    tags: ["Settings"],
    summary: "Clear the household's OpenAI API key (admin only)",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({}), "Cleared"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/anthropic-key",
    tags: ["Settings"],
    summary: "Set the household's Anthropic API key (admin only)",
    description:
      "Validates the key with a minimal 1-token message (Anthropic has no lightweight list-models " +
      "endpoint) before storing it AES-256-GCM-encrypted. The raw key is never echoed back or logged.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.AnthropicKeyRequest) },
    responses: {
      200: jsonResponse(z.object({ valid: z.boolean() }), "`valid: false` if the key failed validation (not an error) — otherwise stored"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/settings/anthropic-key",
    tags: ["Settings"],
    summary: "Clear the household's Anthropic API key (admin only)",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({}), "Cleared"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/settings/active-provider",
    tags: ["Settings"],
    summary: "Get which AI provider is active",
    description:
      "Which of gemini/openai/anthropic generateWithActiveProvider() (lib/ai/activeProvider.ts) " +
      "dispatches to for recipe generation and calendar digitize-from-photo. Defaults to 'gemini' " +
      "if never explicitly set, preserving pre-existing behavior from before multi-provider support.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({ provider: z.enum(["gemini", "openai", "anthropic"]) }), "The active provider"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/settings/active-provider",
    tags: ["Settings"],
    summary: "Set which AI provider is active (admin only)",
    description:
      "Only changes which provider generation calls dispatch to — does not validate that the " +
      "corresponding provider's key is actually configured; an unconfigured active provider simply " +
      "makes generation calls fail with AI_NOT_CONFIGURED until a key is added.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.ActiveAiProviderRequest) },
    responses: {
      200: jsonResponse(z.object({ provider: z.enum(["gemini", "openai", "anthropic"]) }), "The newly-active provider"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/settings/calendar-sync",
    tags: ["Settings"],
    summary: "Turn two-way Google Calendar sync on or off (admin only)",
    description:
      "Turning it on needs `calendarId`, one of the signed-in admin's own calendars from GET /calendar/list, and makes " +
      "that admin's Google account the one sync uses. Choosing another calendar than last time removes the events that " +
      "came from the old one from Home CMS, and leaves Google as it is. Turning it off keeps every event. The " +
      "`calendar-sync` job does the syncing: call POST /jobs/calendar-sync/run to start it right away.",
    security: bearerAuth,
    request: { body: jsonBody(CalendarSyncSettingsRequestSchema) },
    responses: {
      200: jsonResponse(
        z.object({ enabled: z.boolean(), calendarId: z.string().nullable(), ownerName: z.string().nullable() }),
        "The settings now in use",
      ),
      400: errorResponse(
        "VALIDATION_ERROR (no calendarId, or a calendar this admin can't change) or CALENDAR_ERROR (Google isn't connected, or refused the request)",
      ),
      401: commonErrors[401],
      403: commonErrors[403],
      409: errorResponse("CONFLICT: a sync is running now"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/settings/nav-orientation",
    tags: ["Settings"],
    summary: "Get the signed-in member's nav layout preference",
    description:
      "'auto' (default) follows viewport orientation via CSS — portrait shows a horizontal bottom " +
      "bar, landscape shows the vertical sidebar. 'vertical'/'horizontal' force that layout " +
      "regardless of orientation. Returns 'auto' if the account has no linked family member or no " +
      "preference has ever been saved.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.NavOrientation, "The member's nav orientation preference"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/settings/nav-orientation",
    tags: ["Settings"],
    summary: "Set the signed-in member's nav layout preference",
    description: "Upserts on the member's ui_preferences row. Requires a linked family_members row.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.NavOrientation) },
    responses: {
      200: jsonResponse(Schemas.NavOrientation, "The saved preference"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: jsonResponse(z.null(), "NOT_FOUND — no family member profile linked to this account"),
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/pexels-key",
    tags: ["Settings"],
    summary: "Set the household's Pexels API key (admin only)",
    description:
      "Validates the key against the Pexels API before storing it encrypted; the raw key is never " +
      "echoed back or logged.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.PexelsKeyRequest) },
    responses: {
      200: jsonResponse(z.object({ valid: z.boolean() }), "`valid: false` if the key failed validation (not an error) — otherwise stored"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/settings/pexels-key",
    tags: ["Settings"],
    summary: "Clear the household's Pexels API key (admin only)",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({}), "Cleared"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/settings/google-oauth",
    tags: ["Settings"],
    summary: "Get the source of the active Google OAuth client credentials (admin only)",
    description:
      "Never returns the client secret itself — only where the active credentials came from, e.g. " +
      "\"database\" (an admin-supplied override) vs. an env-var fallback.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({ source: z.string() }), "Current credential source"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/google-oauth",
    tags: ["Settings"],
    summary: "Set a database-stored Google OAuth client id/secret override (admin only)",
    description: "Stored AES-256-GCM-encrypted; takes effect on the next OAuth request (built per-request).",
    security: bearerAuth,
    request: { body: jsonBody(GoogleOAuthRequestSchema) },
    responses: {
      200: jsonResponse(z.object({ source: z.literal("database") }), "Stored"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/settings/google-oauth",
    tags: ["Settings"],
    summary: "Clear the database-stored Google OAuth override, reverting to the env-var default (admin only)",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({ source: z.string() }), "Source after clearing (typically the env-var fallback)"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/kids-pin",
    tags: ["Settings"],
    summary: "Set the household's shared Kids Mode PIN (admin only)",
    description:
      "4-6 digit numeric PIN, stored bcrypt-hashed — see POST /auth/verify-pin for how it's later checked.",
    security: bearerAuth,
    request: { body: jsonBody(KidsPinRequestSchema) },
    responses: {
      200: jsonResponse(z.object({ success: z.boolean() }), "PIN set"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/settings/smtp",
    tags: ["Settings"],
    summary: "Check whether SMTP is configured (admin only)",
    description: "Never returns the stored host/user/password — only a boolean.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({ configured: z.boolean() }), "Configuration status"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/smtp",
    tags: ["Settings"],
    summary: "Configure outbound SMTP (admin only)",
    description: "Used for password-reset emails and the test-email endpoint below.",
    security: bearerAuth,
    request: { body: jsonBody(Schemas.SmtpSettingsRequest) },
    responses: {
      200: jsonResponse(z.object({ configured: z.literal(true) }), "Stored"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/settings/smtp",
    tags: ["Settings"],
    summary: "Clear SMTP configuration (admin only)",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({ configured: z.literal(false) }), "Cleared"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/smtp/test",
    tags: ["Settings"],
    summary: "Send a test email to the current admin's own address (admin only)",
    description:
      "Requires the admin's own account to have an email set — this isn't a general \"send to any " +
      "address\" endpoint.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.object({ sent: z.literal(true) }), "Test email sent"),
      400: errorResponse(
        "The admin's account has no email set, or SMTP isn't configured / the send failed " +
          "(both VALIDATION_ERROR)",
      ),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/settings/factory-reset",
    tags: ["Settings"],
    summary: "Wipe household data, optionally including logins/settings (admin only, destructive)",
    description:
      "Requires `confirm: \"RESET\"` as a guard against accidental calls. Two modes: `data-only` " +
      "deletes everything the household entered (recipes, ingredients, meal plans/ratings, kids' picks, chores, " +
      "rewards and balances, lists, tasks, calendar events, notifications, per-person preferences, family members and " +
      "uploaded images), then recreates family_members rows for existing logins. Logins, kitchen screens and settings " +
      "(API keys, Google/OTel/RUM config) are preserved, except that two-way calendar sync is turned off so it can't " +
      "bring deleted events back. Nothing is deleted in Google. `full` does all of " +
      "that plus deletes every refresh token, user login, kitchen screen, and setting (resetting settings to " +
      "DEFAULT_SETTINGS) — genuinely back to a first-boot install; the next page load lands on " +
      "/setup. There is no undo.",
    security: bearerAuth,
    request: { body: jsonBody(FactoryResetRequestSchema) },
    responses: {
      200: jsonResponse(z.object({ mode: z.enum(["data-only", "full"]) }), "Reset completed"),
      400: errorResponse("Missing/invalid mode, or confirm wasn't exactly \"RESET\" (VALIDATION_ERROR)"),
      401: commonErrors[401],
      403: commonErrors[403],
      409: errorResponse("A calendar sync is running, so nothing was deleted (CONFLICT)"),
    },
  });
}
