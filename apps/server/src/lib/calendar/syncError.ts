import type { CalendarSyncErrorInfo } from "@home-cms/shared";

const NOT_LINKED_RE = /not linked|no google calendar connected|no linked google account/i;
const AUTH_EXPIRED_RE =
  /invalid_grant|unauthorized|\b401\b|token.*expired|revoked|insufficient ?(?:authentication|permissions)/i;
// Google answers a wrong client id or secret with 401 too, so this is checked before AUTH_EXPIRED_RE.
const NOT_CONFIGURED_RE = /not configured|invalid_client|unauthorized_client/i;
const CALENDAR_MISSING_RE = /google (?:list events|insert event) failed \(404/i;
const RATE_LIMITED_RE = /rate.?limit|quota|\b429\b/i;
const API_ERROR_RE = /refresh google access token \((?:5\d\d)|google (?:list|insert|update|delete) events? failed|failed to list calendars|calendar api request failed|\b(?:403|404|500|502|503|504)\b/i;

/**
 * Maps any sync error (thrown Error, upstream message, or persisted job error)
 * into a safe, user-facing summary with no OAuth tokens, secrets, URLs, or stack traces.
 */
export function sanitizeCalendarSyncError(error: unknown): CalendarSyncErrorInfo {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";

  if (NOT_LINKED_RE.test(raw)) {
    return {
      code: "not_linked",
      message: "Google Calendar is not connected. Connect with Google to enable syncing.",
      needsReconnect: true,
    };
  }

  if (NOT_CONFIGURED_RE.test(raw)) {
    return {
      code: "not_configured",
      message: "Google sign-in is not set up correctly. An admin can check the Google OAuth client in Settings.",
      needsReconnect: false,
    };
  }

  if (AUTH_EXPIRED_RE.test(raw)) {
    return {
      code: "auth_expired",
      message: "Google Calendar authorization expired or was revoked. Reconnect with Google to resume syncing.",
      needsReconnect: true,
    };
  }

  if (RATE_LIMITED_RE.test(raw)) {
    return {
      code: "rate_limited",
      message: "Google Calendar is limiting requests. Try again in a few minutes.",
      needsReconnect: false,
    };
  }

  if (CALENDAR_MISSING_RE.test(raw)) {
    return {
      code: "api_error",
      message: "Google can't find the calendar any more. An admin can choose another one in Settings.",
      needsReconnect: false,
    };
  }

  if (API_ERROR_RE.test(raw)) {
    return {
      code: "api_error",
      message: "Google Calendar returned an error. Try again in a few minutes.",
      needsReconnect: false,
    };
  }

  return {
    code: "unknown",
    message: "Google Calendar sync failed. Try again in a few minutes.",
    needsReconnect: false,
  };
}
