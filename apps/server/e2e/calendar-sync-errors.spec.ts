import { test, expect } from "./fixtures";

/**
 * E3: Google Calendar sync error and conflict states in the UI.
 * Uses Playwright route interception to stub failing sync responses so no real
 * Google OAuth credentials or external network calls are required.
 */
test.describe("Google Calendar sync error states", () => {
  test("calendar shows an error banner with retry and reconnect actions when sync auth expired", async ({
    page,
  }) => {
    await page.route("**/api/calendar/sync-status", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            enabled: true,
            connected: true,
            status: "error",
            lastSyncedAt: "2026-12-25T18:00:00.000Z",
            lastAttemptAt: "2026-12-26T02:00:00.000Z",
            lastFullSyncAt: null,
            lastSummary: null,
            error: {
              code: "auth_expired",
              message:
                "Google Calendar authorization expired or was revoked. Reconnect with Google to resume syncing.",
              needsReconnect: true,
            },
            running: false,
            conflictCount: 0,
            conflicts: [],
          },
          error: null,
        }),
      });
    });

    await page.goto("/calendar");
    const alert = page.getByRole("alert").filter({ hasText: "Google Calendar sync failed" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Google Calendar sync failed");
    await expect(alert).toContainText("Reconnect with Google to resume syncing.");
    await expect(alert.getByRole("button", { name: "Retry sync" })).toBeVisible();
    await expect(alert.getByRole("link", { name: "Reconnect Google" })).toHaveAttribute(
      "href",
      "/profile",
    );
  });

  test("calendar shows settled sync conflicts until they are dismissed", async ({ page }) => {
    await page.route("**/api/calendar/sync-status", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            enabled: true,
            connected: true,
            status: "conflict",
            lastSyncedAt: "2026-12-26T02:10:00.000Z",
            lastAttemptAt: "2026-12-26T02:10:00.000Z",
            lastFullSyncAt: null,
            lastSummary: "pulled 1, pushed 0",
            error: null,
            running: false,
            conflictCount: 1,
            conflicts: [
              {
                id: "conflict-1",
                calendarEventId: "event-1",
                eventTitle: "Soccer practice",
                resolvedAt: "2026-12-26T02:10:00.000Z",
                keptSide: "local",
                discardedSnapshot: {
                  title: "Soccer practice",
                  startAt: "2026-12-27T16:00:00",
                  endAt: "2026-12-27T17:00:00",
                },
              },
            ],
          },
          error: null,
        }),
      });
    });

    await page.goto("/calendar");
    const banner = page.getByRole("status").filter({ hasText: "1 sync conflict resolved" });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Soccer practice");
    await expect(banner).toContainText("Kept the Home CMS version");

    await banner.getByRole("button", { name: "Dismiss" }).click();
    await expect(banner).toBeHidden();
    // The dismissal is remembered, so the same conflict doesn't come back on the next visit.
    const refreshed = page.waitForResponse("**/api/calendar/sync-status");
    await page.reload();
    await refreshed;
    await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
    await expect(banner).toBeHidden();
  });

  test("planner shows an inline error alert when publishing to Google Calendar fails", async ({
    page,
  }) => {
    await page.route("**/api/calendar/sync", async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            data: null,
            error: {
              code: "CALENDAR_ERROR",
              message:
                "Google Calendar authorization expired or was revoked. Reconnect with Google to resume syncing.",
            },
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.goto("/planner");
    await page.getByRole("button", { name: "More planner actions" }).click();
    await page.getByRole("menuitem", { name: "Publish to calendar" }).click();

    const alert = page.getByRole("alert").filter({ hasText: "Couldn't publish to Google Calendar" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Reconnect with Google to resume syncing.");
    await expect(alert.getByRole("button", { name: "Retry sync" })).toBeVisible();
    await expect(alert.getByRole("link", { name: "Reconnect Google" })).toHaveAttribute(
      "href",
      "/profile",
    );
  });
});
