import { describe, expect, it } from "vitest";
import { eventTimes, weekAndDay } from "@home-cms/shared";

describe("plan dates", () => {
  it("finds the week's Monday, also across a year", () => {
    expect(weekAndDay("2026-07-13")).toEqual({ weekStart: "2026-07-13", dayOfWeek: 0 });
    expect(weekAndDay("2026-07-19")).toEqual({ weekStart: "2026-07-13", dayOfWeek: 6 });
    expect(weekAndDay("2027-01-01")).toEqual({ weekStart: "2026-12-28", dayOfWeek: 4 });
  });

  it("makes an event an hour long, also past midnight, or all day", () => {
    expect(eventTimes("2026-07-18", "14:30")).toEqual({ startAt: "2026-07-18T14:30:00", endAt: "2026-07-18T15:30:00" });
    expect(eventTimes("2026-12-31", "23:30").endAt).toBe("2027-01-01T00:30:00");
    expect(eventTimes("2026-07-18", "")).toEqual({ startAt: "2026-07-18T00:00:00", endAt: "2026-07-18T23:59:00", allDay: 1 });
  });
});
