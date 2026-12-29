import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  CALENDAR_RANGE_MAX_DAYS,
  CreateCalendarEventSchema,
  UpdateCalendarEventSchema,
  CreateTaskSchema,
  UpdateTaskSchema,
  UpdateCalendarViewPreferenceSchema,
} from "@home-cms/shared";
import { bearerAuth, bearerOrScreen, commonErrors, errorResponse, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

const DateRangeQuery = z.object({
  start: z.string().optional().openapi({ example: "2026-07-01", description: "Inclusive ISO start bound" }),
  end: z.string().optional().openapi({ example: "2026-07-31", description: "Inclusive ISO end bound" }),
});

const IsoDateParam = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const ExportDateRangeQuery = z.object({
  start: IsoDateParam.optional().openapi({ example: "2026-07-01", description: "Inclusive start date (YYYY-MM-DD)" }),
  end: IsoDateParam.optional().openapi({ example: "2026-07-31", description: "Inclusive end date (YYYY-MM-DD)" }),
});

const RequiredDateRangeQuery = z.object({
  start: z.string().openapi({ example: "2026-07-01", description: "First day (YYYY-MM-DD)" }),
  end: z.string().openapi({
    example: "2026-07-31",
    description: `Last day, included (YYYY-MM-DD). At most ${CALENDAR_RANGE_MAX_DAYS} days in all`,
  }),
});

// Matches listWritableCalendars() in lib/calendar/sync.ts — a filtered,
// re-shaped slice of the Google Calendar API's CalendarList entries, not the
// raw Google response. Not one of the shared Zod schemas since it's specific
// to this one endpoint.
const WritableCalendarSchema = z.object({
  id: z.string(),
  summary: z.string(),
  primary: z.boolean(),
});

// syncWeekToCalendar() (lib/calendar/sync.ts) only ever resolves
// { synced, failed } counters — per-entry failures are swallowed into the
// `failed` count, not surfaced individually. Despite CalendarSyncConflictSchema
// existing in @home-cms/shared as a read-only audit-log shape, nothing in the
// current sync implementation constructs or returns one; this endpoint does
// NOT surface CalendarSyncConflict objects. Documented as the actual
// implementation, not the aspirational one.
const SyncResultSchema = z.object({
  synced: z.number().int(),
  failed: z.number().int(),
});

const SyncRequestSchema = z.object({
  weekStart: z.string().openapi({ example: "2026-07-13", description: "ISO date of the Monday starting the week to push" }),
});

export function registerCalendarAndTaskPaths(registry: OpenAPIRegistry) {
  // ---- Calendar Events ----

  registry.registerPath({
    method: "get",
    path: "/calendar-events",
    tags: ["Calendar Events"],
    summary: "List standalone calendar events",
    description:
      "Only standalone events (sourceType null) — meal/task/chore-linked calendar rows are created " +
      "by their own domain routes, not returned here. Soft-deleted events (deletedAt set) are " +
      "excluded. Any authenticated user may read/write — a family calendar event is inherently " +
      "collaborative, same as a planned dinner.",
    security: bearerAuth,
    request: { query: DateRangeQuery },
    responses: {
      200: jsonResponse(z.array(Schemas.CalendarEvent), "Matching standalone events, filtered by startAt if start/end given"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/calendar-events",
    tags: ["Calendar Events"],
    summary: "Create a standalone calendar event",
    security: bearerAuth,
    request: { body: jsonBody(CreateCalendarEventSchema) },
    responses: {
      201: jsonResponse(Schemas.CalendarEvent, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/calendar-events/{id}",
    tags: ["Calendar Events"],
    summary: "Get a single calendar event",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(Schemas.CalendarEvent, "The event"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/calendar-events/{id}",
    tags: ["Calendar Events"],
    summary: "Update a calendar event",
    security: bearerAuth,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(UpdateCalendarEventSchema),
    },
    responses: {
      200: jsonResponse(Schemas.CalendarEvent, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/calendar-events/{id}",
    tags: ["Calendar Events"],
    summary: "Delete a calendar event",
    description:
      "Always a soft delete (deletedAt set), never a hard delete — a Google-linked event needs to " +
      "survive long enough for the sync engine to push the cancellation upstream (DELETE to Google, " +
      "best-effort) before it's gone. Standalone events with no googleEventId are soft-deleted too, " +
      "for one uniform code path.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/calendar-events/export",
    tags: ["Calendar Events"],
    summary: "Export the household's calendar events as an .ics file",
    description:
      "Not a JSON envelope response - success returns raw text/calendar content (RFC 5545), one VEVENT " +
      "per live standalone event (sourceType null, not soft-deleted), ordered by start. All-day events " +
      "are written as DATE values. Optional start/end (YYYY-MM-DD) bound events by start date. Cookie " +
      "or bearer auth, so a plain browser link works. Requires family_manager or admin. Error responses (400, 401, 403) use the normal { data, error } envelope.",
    security: bearerAuth,
    request: { query: ExportDateRangeQuery },
    responses: {
      200: {
        description: "An .ics calendar file",
        content: { "text/calendar": { schema: { type: "string", format: "binary" } } },
      },
      400: errorResponse("VALIDATION_ERROR - start/end must be YYYY-MM-DD"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  // ---- Calendar (Google linkage: list / sync / unified) ----

  registry.registerPath({
    method: "get",
    path: "/calendar/list",
    tags: ["Calendar"],
    summary: "List the signed-in user's writable Google calendars",
    description:
      "Requires the user to have completed the `google-calendar` OAuth link (see /api/google-auth/*, " +
      "documented separately). Filtered server-side to calendars where the Google `accessRole` is " +
      "`owner` or `writer` — read-only subscribed calendars are excluded since this list is meant " +
      "for picking a sync target.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(WritableCalendarSchema), "Writable Google calendars"),
      400: jsonResponse(
        z.null(),
        "CALENDAR_ERROR — Google account not linked, token expired/revoked, or the Google API call failed",
      ),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/calendar/sync-status",
    tags: ["Calendar"],
    summary: "Get Google Calendar sync status, sanitized last error, and recent resolved conflicts",
    description:
      "Reads existing scheduled job status, sync cursor state, and the last 7 days of calendar_sync_conflicts " +
      "audit rows (deleted events left out) to surface Google Calendar sync health in the UI. Error messages are always mapped to safe " +
      "user-facing summaries with no OAuth tokens, secrets, or stack traces.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.CalendarSyncStatus, "Current Google Calendar sync status and recent conflicts"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/calendar/sync",
    tags: ["Calendar"],
    summary: "Push one week's meal plan to the linked Google Calendar (family_manager or admin only)",
    description:
      "Triggers syncWeekToCalendar(weekStart, userId): pushes the given week's meal-plan entries to " +
      "the user's linked Google Calendar as events. The response is only a { synced, failed } " +
      "counter pair — per-entry failures inside the sync loop are caught and counted into `failed`, " +
      "not returned as structured detail. Error responses return safe user-facing messages with no " +
      "tokens or upstream exception text. For background sync status and recorded edit conflicts, " +
      "call GET /calendar/sync-status. If no meal plan exists for weekStart, resolves to " +
      "{ synced: 0, failed: 0 } rather than erroring.",
    security: bearerAuth,
    request: { body: jsonBody(SyncRequestSchema) },
    responses: {
      200: jsonResponse(SyncResultSchema, "Sync attempt counters"),
      400: jsonResponse(
        z.null(),
        "VALIDATION_ERROR (missing/invalid weekStart) or CALENDAR_ERROR (sanitized message for unlinked " +
          "account, expired/revoked token, missing OAuth config, rate limit, or Google API failure)",
      ),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/calendar/unified",
    tags: ["Calendar"],
    summary: "Get the merged calendar/meal/task/chore view for a date range",
    description:
      "Backs the shared-display/calendar UI: merges standalone calendar events, planned meals, " +
      "tasks, and chores into one sorted list via getUnifiedRange(start, end), discriminated " +
      "by `kind` (`event` | `meal` | `task` | `chore`). Both start and end are required (unlike " +
      "GET /calendar-events, where they're optional bounds). Chore occurrences are projected across " +
      "the full range from each chore_assignment's actual recurrence (via projectChoreOccurrences), " +
      "not just the current day. `event` and `task` items carry a nullable `memberId` (from " +
      "calendar_events.assignedMemberId / tasks.assignedMemberId) alongside `chore`'s existing " +
      "`memberId`, for calendar UI color-coding by person; `meal` items carry no member attribution " +
      "since meals aren't assigned to an individual.",
    security: bearerOrScreen,
    request: { query: RequiredDateRangeQuery },
    responses: {
      200: jsonResponse(z.array(Schemas.UnifiedCalendarItem), "Unified, date-sorted items"),
      400: jsonResponse(z.null(),
        `VALIDATION_ERROR — start and end must be dates (YYYY-MM-DD), in order, and cover ${CALENDAR_RANGE_MAX_DAYS} days or fewer`,
      ),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/calendar/view-preference",
    tags: ["Calendar"],
    summary: "Get the signed-in member's calendar view preference",
    description:
      "Resolves the signed-in user's linked family_members row and returns its view/filter " +
      "preference row (default view, and which item kinds show by default). If no preference has " +
      "ever been saved, or the account has no linked family member, returns the built-in defaults " +
      "(week view, chores filtered off) rather than 404ing.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(Schemas.CalendarViewPreference, "The member's preference, or defaults"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/calendar/view-preference",
    tags: ["Calendar"],
    summary: "Upsert the signed-in member's calendar view preference",
    description:
      "Creates the preference row on first save, otherwise merges the given fields into the " +
      "existing row. Requires the signed-in account to have a linked family_members row.",
    security: bearerAuth,
    request: { body: jsonBody(UpdateCalendarViewPreferenceSchema) },
    responses: {
      200: jsonResponse(Schemas.CalendarViewPreference, "The saved preference"),
      400: commonErrors[400],
      401: commonErrors[401],
      404: jsonResponse(z.null(), "NOT_FOUND — no family member profile linked to this account"),
    },
  });

  // ---- Tasks ----

  registry.registerPath({
    method: "get",
    path: "/tasks",
    tags: ["Tasks"],
    summary: "List all tasks",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.Task), "All tasks"),
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/tasks",
    tags: ["Tasks"],
    summary: "Create a task",
    security: bearerAuth,
    request: { body: jsonBody(CreateTaskSchema) },
    responses: {
      201: jsonResponse(Schemas.Task, "Created"),
      400: commonErrors[400],
      401: commonErrors[401],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/tasks/{id}",
    tags: ["Tasks"],
    summary: "Get a single task",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(Schemas.Task, "The task"),
      401: commonErrors[401],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/tasks/{id}",
    tags: ["Tasks"],
    summary: "Update a task, or mark it complete/reopened",
    description: "Setting/clearing `completedAt` in the body is also how a task gets marked complete or reopened — there's no separate action route." +
      " A kitchen screen can only send `completedAt`.",
    security: bearerOrScreen,
    request: {
      params: z.object({ id: z.string() }),
      body: jsonBody(UpdateTaskSchema),
    },
    responses: {
      200: jsonResponse(Schemas.Task, "Updated"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/tasks/{id}",
    tags: ["Tasks"],
    summary: "Delete a task",
    description: "Hard delete, unlike calendar events (which are soft-deleted) — tasks have no Google-sync dependency requiring a tombstone.",
    security: bearerAuth,
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      404: notFound,
    },
  });
}
