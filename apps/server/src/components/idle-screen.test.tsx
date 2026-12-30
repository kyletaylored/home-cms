import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_IDLE_SCREEN, isNight, parseIdleScreen } from "@home-cms/shared";
import { fitWithin } from "@/lib/photos/shrink";
import { eventTime, IdleScreenView, photoAfter } from "./idle-screen";

describe("isNight", () => {
  it("runs past midnight, and starts and ends on the minute", () => {
    const night = { from: "22:00", to: "06:00" };
    expect(["21:59", "22:00", "00:00", "05:59", "06:00", "12:00"].map((time) => isNight(time, night))).toEqual([false, true, true, true, false, false]);
  });

  it("also works within one day, and never without a night", () => {
    expect(["00:59", "01:00", "04:59", "05:00"].map((time) => isNight(time, { from: "01:00", to: "05:00" }))).toEqual([false, true, true, false]);
    expect(isNight("23:00", null)).toBe(false);
    expect(isNight("08:00", { from: "08:00", to: "08:00" })).toBe(false);
  });
});

it("falls back to the defaults for a setting that can't be read", () => {
  for (const value of [undefined, "", "no json", '{"delayMinutes":-1,"night":null}', '{"delayMinutes":5,"night":{"from":"25:00","to":"06:00"}}']) {
    expect(parseIdleScreen(value)).toEqual(DEFAULT_IDLE_SCREEN);
  }
  expect(parseIdleScreen('{"delayMinutes":0,"night":null}').delayMinutes).toBe(0);
});

it("names the day of the next event", () => {
  const today = "2026-07-15";
  expect(eventTime({ startAt: "2026-07-15T16:00:00", allDay: false }, today, true)).toBe("Today, 4:00 PM");
  expect(eventTime({ startAt: "2026-07-16T09:30:00", allDay: false }, today, false)).toBe("Tomorrow, 09:30");
  expect(eventTime({ startAt: "2026-07-17", allDay: true }, today, true)).toBe("Friday");
});

it("shrinks a photo to fit, and never makes it larger", () => {
  expect(fitWithin(4000, 3000)).toEqual({ width: 1920, height: 1440 });
  expect(fitWithin(3000, 4000)).toEqual({ width: 1440, height: 1920 });
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  expect(fitWithin(20_000, 2)).toEqual({ width: 1920, height: 1 });
});

it("goes round the photos, also from one that is no longer there", () => {
  expect(["a", "b", "c", null, "gone"].map((id) => photoAfter(["a", "b", "c"], id))).toEqual(["b", "c", "a", "a", "a"]);
  expect(photoAfter(["a"], "a")).toBeNull();
  expect(photoAfter([], null)).toBeNull();
});

describe("IdleScreenView", () => {
  const view = (props: Partial<React.ComponentProps<typeof IdleScreenView>>) =>
    renderToStaticMarkup(
      <IdleScreenView
        photo="/b"
        previous="/a"
        nextEvent={{ title: "Dentist", startAt: "2026-07-15T16:00:00", allDay: false }}
        night={false}
        now={new Date("2026-07-15T19:05:00Z")}
        timeZone="America/Chicago"
        hour12
        {...props}
      />,
    );

  it("shows the photo, and the one before while it fades out", () => {
    const html = view({});
    expect(html.match(/<img /g)).toHaveLength(2);
    expect(html).toMatch(/src="\/b"[^>]*opacity-100/);
    expect(html).toMatch(/src="\/a"[^>]*opacity-0/);
  });

  it("shows household time and the next event", () => {
    const html = view({});
    expect(html).toContain("2:05 PM");
    expect(html).toContain("Wednesday, July 15");
    expect(html).toContain("Today, 4:00 PM");
  });

  it("leaves out an event that has begun or a day that has passed", () => {
    expect(view({ now: new Date("2026-07-15T21:01:00Z") })).not.toContain("Dentist");
    const allDay = { title: "Holiday", startAt: "2026-07-15", allDay: true };
    expect(view({ nextEvent: allDay })).toContain("Holiday");
    expect(view({ nextEvent: allDay, now: new Date("2026-07-16T15:00:00Z") })).not.toContain("Holiday");
  });

  it("shows only a clock at night", () => {
    const html = view({ night: true });
    expect(html).toContain("2:05 PM");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Dentist");
  });
});
