import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalendarSyncStatus } from "@home-cms/shared";
import { CalendarSyncBanner } from "./calendar-sync-banner";

function makeStatus(overrides: Partial<CalendarSyncStatus> = {}): CalendarSyncStatus {
  return {
    enabled: true,
    connected: true,
    status: "ok",
    lastSyncedAt: "2026-12-26T02:15:00.000Z",
    lastAttemptAt: "2026-12-26T02:15:00.000Z",
    lastFullSyncAt: null,
    lastSummary: "pulled 1, pushed 2",
    error: null,
    running: false,
    conflictCount: 0,
    conflicts: [],
    ...overrides,
  };
}

describe("CalendarSyncBanner", () => {
  it("renders nothing when sync is disabled or healthy", () => {
    expect(
      renderToStaticMarkup(
        <CalendarSyncBanner initialStatus={makeStatus({ enabled: false, status: "disabled" })} canRetry canReconnect />,
      ),
    ).toBe("");
    expect(
      renderToStaticMarkup(<CalendarSyncBanner initialStatus={makeStatus()} canRetry canReconnect />),
    ).toBe("");
  });

  it("renders an error alert with Retry sync and Reconnect Google when auth expired", () => {
    const html = renderToStaticMarkup(
      <CalendarSyncBanner
        initialStatus={makeStatus({
          status: "error",
          error: {
            code: "auth_expired",
            message: "Google Calendar authorization expired or was revoked. Reconnect with Google to resume syncing.",
            needsReconnect: true,
          },
        })}
        canRetry
        canReconnect
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Google Calendar sync failed");
    expect(html).toContain("Reconnect with Google to resume syncing.");
    expect(html).toContain("Retry sync");
    expect(html).toContain('href="/profile"');
    expect(html).toContain("Reconnect Google");
  });

  it("sends anyone but the sync owner to that person instead of their own profile", () => {
    const html = renderToStaticMarkup(
      <CalendarSyncBanner
        initialStatus={makeStatus({
          status: "error",
          error: { code: "auth_expired", message: "Authorization expired.", needsReconnect: true },
        })}
        canRetry
        canReconnect={false}
      />,
    );

    expect(html).not.toContain('href="/profile"');
    expect(html).toContain("Ask the person who connected Google Calendar");
  });

  it("omits Reconnect Google for non-auth failures and hides Retry sync for non-admins", () => {
    const html = renderToStaticMarkup(
      <CalendarSyncBanner
        initialStatus={makeStatus({
          status: "error",
          error: {
            code: "api_error",
            message: "Google Calendar returned an error. Try syncing again in a moment.",
            needsReconnect: false,
          },
        })}
        canRetry={false}
        canReconnect
      />,
    );

    expect(html).toContain("Google Calendar sync failed");
    expect(html).toContain("Google Calendar returned an error.");
    expect(html).not.toContain("Reconnect Google");
    expect(html).not.toContain("Retry sync");
  });

  it("mentions conflict count alongside an active sync error", () => {
    const html = renderToStaticMarkup(
      <CalendarSyncBanner
        initialStatus={makeStatus({
          status: "error",
          conflictCount: 2,
          error: {
            code: "rate_limited",
            message: "Google Calendar rate limit reached. Sync will retry automatically.",
            needsReconnect: false,
          },
        })}
        canRetry
        canReconnect
      />,
    );

    expect(html).toContain("2 conflicts also recorded");
  });

  it("renders a dismissible notice with conflict details when only conflicts exist", () => {
    const html = renderToStaticMarkup(
      <CalendarSyncBanner
        initialStatus={makeStatus({
          status: "conflict",
          conflictCount: 1,
          conflicts: [
            {
              id: "c1",
              calendarEventId: "e1",
              eventTitle: "Dentist appointment",
              resolvedAt: "2026-12-26T02:10:00.000Z",
              keptSide: "local",
              discardedSnapshot: {
                title: "Dentist",
                startAt: "2026-12-28T10:00:00",
                endAt: "2026-12-28T11:00:00",
              },
            },
          ],
        })}
        canRetry
        canReconnect
      />,
    );

    expect(html).toContain('role="status"');
    expect(html).toContain("1 sync conflict resolved");
    expect(html).toContain("Dentist appointment");
    expect(html).toContain("Kept the Home CMS version");
    expect(html).toContain('aria-label="Dismiss"');
  });
});
