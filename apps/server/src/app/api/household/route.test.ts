import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { DEFAULT_THEME } from "@home-cms/shared";
import { signAccessToken } from "@/lib/auth/jwt";
import { db } from "@/lib/db/client";
import { mealRatings, recipes, settings, users, SETTING_KEYS } from "@/lib/db/schema";
import { setSetting } from "@/lib/db/settings";

const generate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/activeProvider", () => ({ generateWithActiveProvider: generate }));

const { GET } = await import("./route");
const { POST: rate } = await import("../recipes/[id]/ratings/route");
const { POST: digitize } = await import("../ai/digitize-event/route");

async function login() {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    name: "Member",
    username: `member-${id}`,
    passwordHash: "not-a-real-hash",
    role: "household_member",
  });
  return id;
}

async function request(path: string, userId?: string, body?: unknown) {
  return new NextRequest(`http://localhost/api${path}`, {
    method: body ? "POST" : "GET",
    headers: userId ? { authorization: `Bearer ${await signAccessToken(userId)}` } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeEach(async () => {
  // 11:30 on Sunday evening in Chicago, already Monday in UTC.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-14T05:30:00Z") });
  await setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "America/Chicago");
});

afterEach(async () => {
  vi.useRealTimers();
  await db.delete(settings).where(eq(settings.key, SETTING_KEYS.HOUSEHOLD_TIMEZONE));
});

describe("GET /api/household", () => {
  it("gives any signed-in person the household time zone", async () => {
    const res = await GET(await request("/household", await login()));
    expect(await res.json()).toEqual({
      data: { timeZone: "America/Chicago", currency: "USD", theme: DEFAULT_THEME },
      error: null,
    });
  });

  it("says UTC when no time zone is saved", async () => {
    await db.delete(settings).where(eq(settings.key, SETTING_KEYS.HOUSEHOLD_TIMEZONE));
    const res = await GET(await request("/household", await login()));
    expect((await res.json()).data.timeZone).toBe("UTC");
  });

  it("gives the household's currency", async () => {
    await setSetting(SETTING_KEYS.UNIT_CURRENCY, "EUR");
    try {
      const res = await GET(await request("/household", await login()));
      expect((await res.json()).data.currency).toBe("EUR");
    } finally {
      await setSetting(SETTING_KEYS.UNIT_CURRENCY, "USD");
    }
  });

  it("gives the household's theme, and the standard one when the saved one can't be read", async () => {
    const theme = { surface: "cool", accent: "#1f4e8c", corners: "round", mode: "auto" };
    const userId = await login();
    const saved = async () => (await (await GET(await request("/household", userId))).json()).data.theme;
    try {
      await setSetting(SETTING_KEYS.THEME, JSON.stringify(theme));
      expect(await saved()).toEqual(theme);
      await setSetting(SETTING_KEYS.THEME, "{");
      expect(await saved()).toEqual(DEFAULT_THEME);
    } finally {
      await db.delete(settings).where(eq(settings.key, SETTING_KEYS.THEME));
    }
  });

  it("needs a sign-in", async () => {
    expect((await GET(await request("/household"))).status).toBe(401);
  });
});

describe("dates near midnight at home", () => {
  async function rateRecipe(body: Record<string, unknown>) {
    const id = randomUUID();
    await db.insert(recipes).values({ id, name: "Soup", instructions: "Simmer" });
    const res = await rate(await request(`/recipes/${id}/ratings`, await login(), { rating: 4, ratedBy: "family", ...body }), {
      params: Promise.resolve({ id }),
    });
    expect(res.status).toBe(201);
    return (await db.query.mealRatings.findFirst({ where: eq(mealRatings.recipeId, id) }))?.cookedOn;
  }

  it("saves a rating without a date under today's date at home", async () => {
    expect(await rateRecipe({})).toBe("2026-12-13");
  });

  it("keeps the date a rating was sent with", async () => {
    expect(await rateRecipe({ cookedOn: "2026-12-01" })).toBe("2026-12-01");
  });

  it("tells the AI today's date at home when it reads an event", async () => {
    generate.mockResolvedValue(null);
    await digitize(await request("/ai/digitize-event", await login(), { text: "Piano next Tuesday" }));
    expect(generate.mock.calls[0]![0].user).toContain("Reference date (today): 2026-12-13");
  });
});
