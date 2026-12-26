import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ScheduledJob } from "@home-cms/shared";

vi.mock("@/components/ui/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { ScheduledJobsSection } from "./scheduled-jobs-section";

function makeJob(overrides: Partial<ScheduledJob>): ScheduledJob {
  return {
    id: "calendar-sync",
    name: "Google Calendar sync",
    description: "Pulls and pushes household events, meals, and tasks when Google Calendar is enabled and linked",
    schedule: { kind: "interval", everyMinutes: 5 },
    scheduleLabel: "Every 5 minutes",
    timeZone: "UTC",
    lastStatus: "skipped",
    lastStartedAt: "2026-07-15T12:00:00.000Z",
    lastFinishedAt: "2026-07-15T12:00:00.050Z",
    lastDurationMs: 50,
    lastSummary: "No Google Calendar connected",
    lastError: null,
    nextRunAt: "2026-07-15T12:05:00.000Z",
    running: false,
    ...overrides,
  };
}

describe("ScheduledJobsSection", () => {
  it("renders skipped status with a quiet neutral badge and the reason message", () => {
    const html = renderToStaticMarkup(
      <ScheduledJobsSection
        initialJobs={[makeJob({ lastStatus: "skipped", lastSummary: "No Google Calendar connected" })]}
      />,
    );

    expect(html).toContain("Skipped");
    expect(html).toContain("No Google Calendar connected");
    expect(html).toContain("bg-secondary");
    expect(html).toContain("text-muted-foreground");
    expect(html).not.toContain("Succeeded");
  });

  it("renders succeeded status with its summary message", () => {
    const html = renderToStaticMarkup(
      <ScheduledJobsSection
        initialJobs={[makeJob({ lastStatus: "success", lastSummary: "pulled 2, pushed 1" })]}
      />,
    );

    expect(html).toContain("Succeeded");
    expect(html).toContain("pulled 2, pushed 1");
    expect(html).not.toContain("Skipped");
  });

  it("renders reconnect and calendar links when calendar-sync fails due to expired auth", () => {
    const html = renderToStaticMarkup(
      <ScheduledJobsSection
        initialJobs={[
          makeJob({
            lastStatus: "failed",
            lastSummary: null,
            lastError: "CALENDAR_ERROR: Failed to refresh Google access token (400 invalid_grant)",
          }),
        ]}
      />,
    );

    expect(html).toContain("Failed");
    expect(html).toContain('href="/profile"');
    expect(html).toContain("Reconnect Google");
    expect(html).toContain('href="/calendar"');
    expect(html).toContain("View calendar");
  });

  it("doesn't send another admin to reconnect their own Google account", () => {
    const html = renderToStaticMarkup(
      <ScheduledJobsSection
        ownsCalendarSync={false}
        initialJobs={[makeJob({ lastStatus: "failed", lastError: "refresh failed (400 invalid_grant)" })]}
      />,
    );

    expect(html).not.toContain('href="/profile"');
    expect(html).toContain("Ask the person who connected Google Calendar");
  });
});
