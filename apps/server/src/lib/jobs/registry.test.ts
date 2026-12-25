import { describe, expect, it, vi, beforeEach } from "vitest";

const runSyncCycleMock = vi.fn();
vi.mock("@/lib/calendar/syncEngine", () => ({
  runSyncCycle: (...args: unknown[]) => runSyncCycleMock(...args),
}));

const { getJobDefinition } = await import("./registry");

const ctx = {
  now: new Date("2026-07-15T12:00:00.000Z"),
  timeZone: "UTC",
  trigger: "manual" as const,
};

beforeEach(() => {
  runSyncCycleMock.mockReset();
});

describe("calendar-sync job definition", () => {
  it("reports skipped with a clear message when Google Calendar sync is disabled", async () => {
    runSyncCycleMock.mockResolvedValueOnce({ ran: false, reason: "disabled" });
    const job = getJobDefinition("calendar-sync");
    expect(job).toBeDefined();
    const result = await job!.run(ctx);
    expect(result).toEqual({
      status: "skipped",
      summary: "Google Calendar sync is turned off",
    });
  });

  it("reports skipped with a clear message when enabled with no linked account", async () => {
    runSyncCycleMock.mockResolvedValueOnce({ ran: false, reason: "no linked Google account" });
    const job = getJobDefinition("calendar-sync");
    const result = await job!.run(ctx);
    expect(result).toEqual({
      status: "skipped",
      summary: "No Google Calendar connected",
    });
  });

  it("reports success summary when at least one account is linked and sync runs", async () => {
    runSyncCycleMock.mockResolvedValueOnce({ ran: true, reason: "pulled 2, pushed 1" });
    const job = getJobDefinition("calendar-sync");
    const result = await job!.run(ctx);
    expect(result).toEqual({
      summary: "pulled 2, pushed 1",
    });
  });
});
