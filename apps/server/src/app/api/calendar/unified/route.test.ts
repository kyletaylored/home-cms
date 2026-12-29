import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/middleware", () => ({ requireAuthOrDevice: vi.fn(async () => ({ kind: "user" })) }));
const getUnifiedRange = vi.hoisted(() => vi.fn(async () => []));
vi.mock("@/lib/calendar/getUnifiedRange", () => ({ getUnifiedRange }));

import { GET } from "./route";

const get = (query: string) => GET(new NextRequest(`http://localhost/api/calendar/unified?${query}`));

beforeEach(() => getUnifiedRange.mockClear());

describe("GET /api/calendar/unified", () => {
  it.each([
    ["one day", "2026-07-01", "2026-07-01"],
    ["the longest range, 62 days", "2026-07-01", "2026-08-31"],
  ])("answers for %s", async (_name, start, end) => {
    expect((await get(`start=${start}&end=${end}`)).status).toBe(200);
    expect(getUnifiedRange).toHaveBeenCalledWith(start, end);
  });

  it.each([
    ["no end", "start=2026-07-01"],
    ["63 days", "start=2026-07-01&end=2026-09-01"],
    ["thousands of years", "start=0001-01-01&end=9999-12-31"],
    ["an end before the start", "start=2026-07-02&end=2026-07-01"],
    ["a day that doesn't exist", "start=2026-02-31&end=2026-03-01"],
    ["a date with a time", "start=2026-07-01T00:00:00Z&end=2026-07-02"],
    ["text", "start=a&end=b"],
  ])("refuses %s without reading the calendar", async (_name, query) => {
    const res = await get(query);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
    expect(getUnifiedRange).not.toHaveBeenCalled();
  });
});
