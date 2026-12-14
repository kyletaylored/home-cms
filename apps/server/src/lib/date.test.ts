import { describe, it, expect } from "vitest";
import { currentWeekStart, formatWeekRange, todayInZone } from "./date";

// Sun 2026-12-13 23:30 in Chicago (UTC-6) == Mon 2026-12-14 05:30 UTC.
const lateSundayChicago = new Date("2026-12-14T05:30:00Z");

describe("week computation honours the timezone", () => {
  it("late Sunday local is still Sunday, so the week starts the previous Monday", () => {
    expect(todayInZone(lateSundayChicago, "America/Chicago")).toBe("2026-12-13");
    expect(currentWeekStart(lateSundayChicago, "America/Chicago")).toBe("2026-12-07");
  });
  it("same instant in UTC is Monday, starting a new week", () => {
    expect(currentWeekStart(lateSundayChicago, "UTC")).toBe("2026-12-14");
  });
  it("east of UTC rolls forward early", () => {
    expect(currentWeekStart(new Date("2026-12-13T20:00:00Z"), "Pacific/Auckland")).toBe("2026-12-14");
  });
  it("falls back on an invalid zone", () => {
    expect(currentWeekStart(lateSundayChicago, "Not/AZone")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("formatWeekRange", () => {
  it("labels the week by its own dates whatever the server timezone (UTC-6 used to show the day before)", () => {
    const previousTz = process.env.TZ;
    process.env.TZ = "America/Chicago";
    try {
      expect(formatWeekRange("2026-12-14")).toBe("Dec 14 – Dec 20");
    } finally {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    }
  });
});
