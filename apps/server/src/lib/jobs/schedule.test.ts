import { describe, it, expect } from "vitest";
import {
  computeNextRun,
  formatSchedule,
  getZonedParts,
  isRunMissed,
  resolveTimeZone,
  zonedWallClockToUtc,
} from "./schedule";

describe("resolveTimeZone", () => {
  it("keeps valid IANA time zones", () => {
    expect(resolveTimeZone("America/Chicago")).toBe("America/Chicago");
    expect(resolveTimeZone("UTC")).toBe("UTC");
  });

  it("falls back to UTC for empty or invalid time zones", () => {
    expect(resolveTimeZone(null)).toBe("UTC");
    expect(resolveTimeZone("")).toBe("UTC");
    expect(resolveTimeZone("Mars/Olympus_Mons")).toBe("UTC");
  });
});

describe("computeNextRun", () => {
  it("computes interval schedules relative to from", () => {
    const from = new Date("2026-07-15T12:00:00.000Z");
    const next = computeNextRun({ kind: "interval", everyMinutes: 5 }, from, "UTC");
    expect(next.toISOString()).toBe("2026-07-15T12:05:00.000Z");
  });

  it("computes daily schedules in the household time zone", () => {
    // 2026-07-15 02:00 CDT (07:00Z) -> same day 03:00 CDT (08:00Z)
    const before = new Date("2026-07-15T07:00:00.000Z");
    expect(computeNextRun({ kind: "daily", hour: 3, minute: 0 }, before, "America/Chicago").toISOString()).toBe(
      "2026-07-15T08:00:00.000Z",
    );

    // 2026-07-15 03:00 CDT exact -> strictly after, so next day 03:00 CDT
    const exact = new Date("2026-07-15T08:00:00.000Z");
    expect(computeNextRun({ kind: "daily", hour: 3, minute: 0 }, exact, "America/Chicago").toISOString()).toBe(
      "2026-07-16T08:00:00.000Z",
    );

    // 2026-07-15 21:00 CDT is already 2026-07-16 02:00Z in UTC — must still target Chicago's tomorrow (Jul 16 03:00 CDT)
    const eveningLocal = new Date("2026-07-16T02:00:00.000Z");
    expect(computeNextRun({ kind: "daily", hour: 3, minute: 0 }, eveningLocal, "America/Chicago").toISOString()).toBe(
      "2026-07-16T08:00:00.000Z",
    );
  });

  it("handles DST spring-forward transitions in America/Chicago", () => {
    // 2026-03-08: clocks jump 02:00 CST -> 03:00 CDT.
    // A 03:00 daily job shifts from 09:00Z (CST, Mar 7) to 08:00Z (CDT, Mar 8).
    const mar7Morning = new Date("2026-03-07T09:05:00.000Z");
    expect(
      computeNextRun({ kind: "daily", hour: 3, minute: 0 }, mar7Morning, "America/Chicago").toISOString(),
    ).toBe("2026-03-08T08:00:00.000Z");

    // A 02:30 time falls inside the skipped hour and resolves cleanly past the gap (03:30 CDT = 08:30Z).
    const resolved = zonedWallClockToUtc(2026, 3, 8, 2, 30, "America/Chicago");
    const parts = getZonedParts(resolved, "America/Chicago");
    expect(parts.year).toBe(2026);
    expect(parts.month).toBe(3);
    expect(parts.day).toBe(8);
    expect(parts.hour).toBe(3);
    expect(parts.minute).toBe(30);
  });

  it("handles DST fall-back without running twice on the same day", () => {
    // 2026-11-01: clocks fall back 02:00 CDT -> 01:00 CST.
    const beforeOverlap = new Date("2026-11-01T05:00:00.000Z"); // 00:00 CDT
    const firstOccurrence = computeNextRun({ kind: "daily", hour: 1, minute: 30 }, beforeOverlap, "America/Chicago");
    expect(firstOccurrence.toISOString()).toBe("2026-11-01T06:30:00.000Z"); // 01:30 CDT

    // After running at the first 01:30, the next run must be Nov 2 at 01:30 CST (07:30Z), not the repeated 01:30 CST.
    const nextDay = computeNextRun({ kind: "daily", hour: 1, minute: 30 }, firstOccurrence, "America/Chicago");
    expect(nextDay.toISOString()).toBe("2026-11-02T07:30:00.000Z");
  });

  it("picks the first occurrence during DST fall-back in UTC+0 and positive-offset time zones", () => {
    // Europe/London 2026-10-25: 02:00 BST (+1) -> 01:00 GMT (+0)
    const londonBefore = new Date("2026-10-25T00:00:00.000Z"); // 01:00 BST
    const londonFirst = computeNextRun({ kind: "daily", hour: 1, minute: 30 }, londonBefore, "Europe/London");
    expect(londonFirst.toISOString()).toBe("2026-10-25T00:30:00.000Z"); // 01:30 BST, not 01:30Z GMT
    expect(
      computeNextRun({ kind: "daily", hour: 1, minute: 30 }, londonFirst, "Europe/London").toISOString(),
    ).toBe("2026-10-26T01:30:00.000Z");

    // Europe/Berlin 2026-10-25: 03:00 CEST (+2) -> 02:00 CET (+1)
    const berlinBefore = new Date("2026-10-25T00:00:00.000Z"); // 02:00 CEST
    const berlinFirst = computeNextRun({ kind: "daily", hour: 2, minute: 30 }, berlinBefore, "Europe/Berlin");
    expect(berlinFirst.toISOString()).toBe("2026-10-25T00:30:00.000Z"); // 02:30 CEST, not 01:30Z CET
    expect(
      computeNextRun({ kind: "daily", hour: 2, minute: 30 }, berlinFirst, "Europe/Berlin").toISOString(),
    ).toBe("2026-10-26T01:30:00.000Z");

    // Australia/Sydney 2026-04-05: 03:00 AEDT (+11) -> 02:00 AEST (+10)
    const sydneyBefore = new Date("2026-04-04T15:00:00.000Z"); // 02:00 AEDT
    const sydneyFirst = computeNextRun({ kind: "daily", hour: 2, minute: 30 }, sydneyBefore, "Australia/Sydney");
    expect(sydneyFirst.toISOString()).toBe("2026-04-04T15:30:00.000Z"); // 02:30 AEDT, not 16:30Z AEST
    expect(
      computeNextRun({ kind: "daily", hour: 2, minute: 30 }, sydneyFirst, "Australia/Sydney").toISOString(),
    ).toBe("2026-04-05T16:30:00.000Z");
  });

  it("computes weekly schedules across week and month boundaries", () => {
    // 2026-01-28 is Wednesday (weekday 3). Target Sunday (0) at 04:00 UTC -> Feb 1, 2026.
    const wed = new Date("2026-01-28T10:00:00.000Z");
    expect(
      computeNextRun({ kind: "weekly", dayOfWeek: 0, hour: 4, minute: 0 }, wed, "UTC").toISOString(),
    ).toBe("2026-02-01T04:00:00.000Z");

    // On Sunday after 04:00, advances to next Sunday Feb 8.
    const sunLater = new Date("2026-02-01T04:00:00.000Z");
    expect(
      computeNextRun({ kind: "weekly", dayOfWeek: 0, hour: 4, minute: 0 }, sunLater, "UTC").toISOString(),
    ).toBe("2026-02-08T04:00:00.000Z");
  });
});

describe("isRunMissed", () => {
  it("returns false when a job has never run", () => {
    expect(isRunMissed({ kind: "daily", hour: 3, minute: 0 }, null, new Date("2026-07-15T10:00:00Z"), "UTC")).toBe(
      false,
    );
  });

  it("returns true when one or more scheduled slots elapsed since last run", () => {
    const last = new Date("2026-07-12T03:00:05.000Z");
    const now = new Date("2026-07-15T10:00:00.000Z");
    expect(isRunMissed({ kind: "daily", hour: 3, minute: 0 }, last, now, "UTC")).toBe(true);

    const recent = new Date("2026-07-15T03:00:01.000Z");
    expect(isRunMissed({ kind: "daily", hour: 3, minute: 0 }, recent, now, "UTC")).toBe(false);
  });

  it("detects missed interval runs", () => {
    const last = new Date("2026-07-15T10:00:00.000Z");
    expect(
      isRunMissed({ kind: "interval", everyMinutes: 5 }, last, new Date("2026-07-15T10:04:59.000Z"), "UTC"),
    ).toBe(false);
    expect(
      isRunMissed({ kind: "interval", everyMinutes: 5 }, last, new Date("2026-07-15T10:30:00.000Z"), "UTC"),
    ).toBe(true);
  });
});

describe("formatSchedule", () => {
  it("formats interval, daily, and weekly schedules in sentence case", () => {
    expect(formatSchedule({ kind: "interval", everyMinutes: 1 })).toBe("Every minute");
    expect(formatSchedule({ kind: "interval", everyMinutes: 5 })).toBe("Every 5 minutes");
    expect(formatSchedule({ kind: "daily", hour: 0, minute: 5 })).toBe("Daily at 12:05 AM");
    expect(formatSchedule({ kind: "daily", hour: 3, minute: 0 })).toBe("Daily at 3:00 AM");
    expect(formatSchedule({ kind: "daily", hour: 12, minute: 0 })).toBe("Daily at 12:00 PM");
    expect(formatSchedule({ kind: "weekly", dayOfWeek: 0, hour: 2, minute: 30 })).toBe("Weekly on Sunday at 2:30 AM");
  });
});
