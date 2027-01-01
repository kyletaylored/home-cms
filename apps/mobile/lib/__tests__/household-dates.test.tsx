import React from "react";
import { Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { getHouseholdDates, useHouseholdDates } from "../household-dates";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(async () => "http://home") }));

let mockCachedZone: string | null = null;
jest.mock("@/lib/cache/local-cache", () => ({
  getCachedTimeZone: async () => mockCachedZone,
  cacheTimeZone: async (zone: string) => void (mockCachedZone = zone),
}));

const mockFetch = jest.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;
const answer = (timeZone: string) => ({ status: 200, json: async () => ({ data: { timeZone }, error: null }) });
const offline = () => mockFetch.mockRejectedValue(new TypeError("Network request failed"));

const CHICAGO = { today: "2026-12-13", weekStart: "2026-12-07" };

beforeEach(() => {
  // 11:30 on Sunday evening in Chicago, already Monday in UTC.
  jest.useFakeTimers({ now: new Date("2026-12-14T05:30:00Z") });
  mockFetch.mockReset();
  mockCachedZone = null;
});
afterEach(() => jest.useRealTimers());

function Week() {
  const dates = useHouseholdDates();
  return <Text>{dates ? dates.weekStart : "waiting"}</Text>;
}

it("uses the household's day and week, not UTC's", async () => {
  mockFetch.mockResolvedValue(answer("America/Chicago"));
  expect(await getHouseholdDates()).toEqual(CHICAGO);
});

it("uses the last known zone when the server can't be reached", async () => {
  mockCachedZone = "America/Chicago";
  offline();
  expect(await getHouseholdDates()).toEqual(CHICAGO);
});

it("follows the device when no zone was ever loaded", async () => {
  offline();
  expect((await getHouseholdDates()).today).toMatch(/^2026-12-1[34]$/);
});

it("shows no week until the zone is known, so the wrong one never loads", async () => {
  let respond: (value: unknown) => void = () => {};
  mockFetch.mockReturnValue(new Promise((resolve) => (respond = resolve)));
  await render(<Week />);
  await act(async () => void (await jest.advanceTimersByTimeAsync(0)));
  expect(screen.getByText("waiting")).toBeTruthy();

  respond(answer("America/Chicago"));
  await act(async () => void (await jest.advanceTimersByTimeAsync(0)));
  expect(screen.getByText("2026-12-07")).toBeTruthy();
});

it("starts from the last known zone, then takes a changed one", async () => {
  mockCachedZone = "America/Chicago";
  let respond: (value: unknown) => void = () => {};
  mockFetch.mockReturnValue(new Promise((resolve) => (respond = resolve)));
  await render(<Week />);
  await act(async () => void (await jest.advanceTimersByTimeAsync(0)));
  expect(screen.getByText("2026-12-07")).toBeTruthy();

  respond(answer("Pacific/Auckland"));
  await act(async () => void (await jest.advanceTimersByTimeAsync(0)));
  expect(screen.getByText("2026-12-14")).toBeTruthy();
});
