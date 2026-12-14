import { describe, it, expect } from "vitest";
import { googleTimes } from "./googleCalendarApi";

describe("googleTimes", () => {
  it("sends a Google-pulled all-day event (bare dates, exclusive end) as dates, unchanged", () => {
    expect(googleTimes({ startAt: "2042-03-05", endAt: "2042-03-06", allDay: 1 }, "America/Chicago")).toEqual({
      start: { date: "2042-03-05" },
      end: { date: "2042-03-06" },
    });
  });

  it("sends an app-created all-day event (T00:00 to T23:59) as dates with an exclusive end", () => {
    expect(
      googleTimes({ startAt: "2042-03-05T00:00:00", endAt: "2042-03-07T23:59:00", allDay: 1 }, "America/Chicago"),
    ).toEqual({ start: { date: "2042-03-05" }, end: { date: "2042-03-08" } });
  });

  it("sends a timed event as dateTime with the time zone", () => {
    expect(
      googleTimes({ startAt: "2042-03-05T16:00:00-06:00", endAt: "2042-03-05T17:00:00-06:00", allDay: 0 }, "America/Chicago"),
    ).toEqual({
      start: { dateTime: "2042-03-05T16:00:00-06:00", timeZone: "America/Chicago" },
      end: { dateTime: "2042-03-05T17:00:00-06:00", timeZone: "America/Chicago" },
    });
  });

  it("sends a mixed-shape all-day event (bare start, datetime end) as a matching pair of dates", () => {
    expect(googleTimes({ startAt: "2042-03-05", endAt: "2042-03-06T23:59:00", allDay: 1 }, "UTC")).toEqual({
      start: { date: "2042-03-05" },
      end: { date: "2042-03-07" },
    });
  });
});
