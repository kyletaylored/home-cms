import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { signAccessToken } from "@/lib/auth/jwt";
import { db } from "@/lib/db/client";
import { SETTING_KEYS, users } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { PATCH } from "./route";

let token: string;
beforeAll(async () => {
  const id = randomUUID();
  await db.insert(users).values({ id, name: "Theme Admin", username: `theme-${id.slice(0, 8)}`, passwordHash: "x", role: "admin" });
  token = await signAccessToken(id);
});

const save = (theme: string) =>
  PATCH(
    new NextRequest("http://localhost/api/settings", {
      method: "PATCH",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ theme }),
    }),
  );

describe("PATCH /api/settings theme", () => {
  const theme = { surface: "cool", accent: "#1f4e8c", corners: "round", mode: "auto" };

  it("stores only the choices it knows", async () => {
    expect((await save(JSON.stringify({ ...theme, accent: "#1F4E8C", css: "body{}" }))).status).toBe(200);
    expect(JSON.parse((await getSetting(SETTING_KEYS.THEME))!)).toEqual(theme);
  });

  it.each([
    ["text that isn't JSON", "dark"],
    ["an empty value", ""],
    ["a missing choice", JSON.stringify({ surface: "cool" })],
    ["CSS in the accent", JSON.stringify({ ...theme, accent: "red;}body{display:none" })],
    ["an unknown background", JSON.stringify({ ...theme, surface: "url(x)" })],
  ])("refuses %s and keeps the old theme", async (_name, value) => {
    const before = await getSetting(SETTING_KEYS.THEME);
    expect((await save(value)).status).toBe(400);
    expect(await getSetting(SETTING_KEYS.THEME)).toBe(before);
  });
});
