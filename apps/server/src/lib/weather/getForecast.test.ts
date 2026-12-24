import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/settings", () => ({ getSetting: async () => "60614" }));

const place = { places: [{ latitude: "41.9", longitude: "-87.6" }] };
const weather = { current: { temperature_2m: 21, weather_code: 1, is_day: 1 } };
const online = async (url: string | URL | Request) => Response.json(String(url).includes("zippopotam") ? place : weather);

describe("getForecast without internet", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("returns null instead of throwing, and doesn't try again on every page load", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", fetchMock);
    const { getForecast } = await import("./getForecast");
    expect(await getForecast()).toBeNull();
    expect(await getForecast()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps the last known weather, and recovers when the internet is back", async () => {
    vi.stubGlobal("fetch", vi.fn(online));
    const { getForecast } = await import("./getForecast");
    expect((await getForecast())?.temperatureC).toBe(21);

    vi.advanceTimersByTime(21 * 60_000);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect((await getForecast())?.temperatureC).toBe(21);

    vi.advanceTimersByTime(2 * 60_000);
    weather.current.temperature_2m = 5;
    vi.stubGlobal("fetch", vi.fn(online));
    expect((await getForecast())?.temperatureC).toBe(5);
  });
});
