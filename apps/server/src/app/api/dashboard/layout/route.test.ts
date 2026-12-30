import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { signAccessToken } from "@/lib/auth/jwt";
import { db } from "@/lib/db/client";
import { dashboardLayouts, dashboardLayoutWidgets, familyMembers, users } from "@/lib/db/schema";
import { seedDashboardWidgetDefinitions } from "@/lib/db/seed-catalog";
import { GET, PUT } from "./route";

async function person(role: "member" | "child" = "member", withProfile = true) {
  const id = randomUUID();
  await db.insert(users).values({ id, name: "Dash", username: `dash-${id.slice(0, 8)}`, passwordHash: "x", role });
  const memberId = randomUUID();
  if (withProfile) await db.insert(familyMembers).values({ id: memberId, name: "Dash", userId: id });
  return { memberId, token: await signAccessToken(id) };
}

const call = (token: string | null, body?: unknown) => {
  const request = new NextRequest("http://localhost/api/dashboard/layout", {
    method: body === undefined ? "GET" : "PUT",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return body === undefined ? GET(request) : PUT(request);
};
const at = (widgetDefinitionId: string, x = 0, y = 0, w = 1, h = 1) => ({ widgetDefinitionId, x, y, w, h });

beforeAll(async () => {
  await seedDashboardWidgetDefinitions();
});

describe("PUT /api/dashboard/layout", () => {
  let me: Awaited<ReturnType<typeof person>>;
  beforeEach(async () => {
    me = await person();
  });

  it("creates a dashboard, and returns it in the order it was sent", async () => {
    const res = await call(me.token, { widgets: [at("weather", 1), at("clock", 0)] });
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.widgets.map((w: { widgetDefinitionId: string }) => w.widgetDefinitionId)).toEqual(["weather", "clock"]);
    expect(data.widgets[0]).toMatchObject({ sortOrder: 0, gridX: 1, gridY: 0, widthCols: 1, heightRows: 1 });

    const read = (await (await call(me.token)).json()).data;
    expect(read.widgets.map((w: { id: string }) => w.id)).toEqual(data.widgets.map((w: { id: string }) => w.id));
  });

  it("keeps the settings of a widget that stays, and removes one that is left out", async () => {
    const first = (await (await call(me.token, { widgets: [at("list_preview"), at("clock", 1)] })).json()).data;
    const list = first.widgets[0];
    await db.update(dashboardLayoutWidgets).set({ configJson: '{"listId":"x"}' }).where(eq(dashboardLayoutWidgets.id, list.id));

    const second = (await (await call(me.token, { widgets: [at("weather"), at("list_preview", 1, 0, 2, 2)] })).json()).data;
    expect(second.layoutId).toBe(first.layoutId);
    expect(second.widgets).toHaveLength(2);
    expect(second.widgets[1]).toMatchObject({ id: list.id, configJson: '{"listId":"x"}', widthCols: 2, sortOrder: 1 });
  });

  it("leaves everyone else's dashboard alone", async () => {
    const other = await person();
    await call(other.token, { widgets: [at("clock")] });
    await call(me.token, { widgets: [at("weather")] });
    expect((await (await call(other.token)).json()).data.widgets).toMatchObject([{ widgetDefinitionId: "clock" }]);
  });

  it.each([
    ["no widgets", []],
    ["the same widget twice", [at("clock"), at("clock", 1)]],
    ["a widget that sticks out", [at("clock", 3, 0, 2)]],
    ["a negative place", [at("clock", 0, -1)]],
    ["an unknown widget", [at("clock"), at("nope", 1)]],
  ])("refuses %s and changes nothing", async (_name, widgets) => {
    await call(me.token, { widgets: [at("weather")] });
    expect((await call(me.token, { widgets })).status).toBe(400);
    expect((await (await call(me.token)).json()).data.widgets).toMatchObject([{ widgetDefinitionId: "weather" }]);
  });

  it("refuses a request that isn't JSON, no sign-in, a child, and a login without a profile", async () => {
    expect((await call(me.token, null)).status).toBe(400);
    expect((await call(null, { widgets: [at("clock")] })).status).toBe(401);
    const child = await person("child");
    expect((await call(child.token, { widgets: [at("clock")] })).status).toBe(403);
    expect(await db.query.dashboardLayouts.findFirst({ where: eq(dashboardLayouts.memberId, child.memberId) })).toBeUndefined();
    expect((await call((await person("member", false)).token, { widgets: [at("clock")] })).status).toBe(404);
  });
});
