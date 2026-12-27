import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { users, SETTING_KEYS } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import * as settingsRoute from "./route";
import * as activeProvider from "./active-provider/route";
import * as anthropicKey from "./anthropic-key/route";
import * as calendarSync from "./calendar-sync/route";
import * as factoryReset from "./factory-reset/route";
import * as geminiKey from "./gemini-key/route";
import * as googleOauth from "./google-oauth/route";
import * as kidsPin from "./kids-pin/route";
import * as openaiKey from "./openai-key/route";
import * as pexelsKey from "./pexels-key/route";
import * as smtp from "./smtp/route";
import * as smtpTest from "./smtp/test/route";

type Role = "admin" | "family_manager" | "household_member";
type Handler = (request: NextRequest) => Promise<Response>;

/** Every settings route that calls requireRole(…, "admin"), with the methods it exports. */
const ADMIN_ROUTES: { path: string; mod: Record<string, unknown>; methods: string[] }[] = [
  { path: "/api/settings", mod: settingsRoute, methods: ["GET", "PATCH"] },
  { path: "/api/settings/active-provider", mod: activeProvider, methods: ["PUT"] },
  { path: "/api/settings/anthropic-key", mod: anthropicKey, methods: ["POST", "DELETE"] },
  { path: "/api/settings/calendar-sync", mod: calendarSync, methods: ["PUT"] },
  { path: "/api/settings/factory-reset", mod: factoryReset, methods: ["POST"] },
  { path: "/api/settings/gemini-key", mod: geminiKey, methods: ["POST", "DELETE"] },
  { path: "/api/settings/google-oauth", mod: googleOauth, methods: ["GET", "POST", "DELETE"] },
  { path: "/api/settings/kids-pin", mod: kidsPin, methods: ["POST"] },
  { path: "/api/settings/openai-key", mod: openaiKey, methods: ["POST", "DELETE"] },
  { path: "/api/settings/pexels-key", mod: pexelsKey, methods: ["POST", "DELETE"] },
  { path: "/api/settings/smtp", mod: smtp, methods: ["GET", "POST", "DELETE"] },
  { path: "/api/settings/smtp/test", mod: smtpTest, methods: ["POST"] },
];

async function tokenFor(role: Role) {
  const id = randomUUID();
  const suffix = id.slice(0, 8);
  await db.insert(users).values({
    id,
    name: `Settings Route ${role} ${suffix}`,
    username: `settings-${role}-${suffix}`,
    passwordHash: "not-a-real-hash",
    role,
  });
  return signAccessToken(id);
}

function call(path: string, method: string, token?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  // Empty object body: a route that validates before checking the role would answer 400, not 403.
  const body = method === "GET" ? undefined : "{}";
  return new NextRequest(`http://localhost${path}`, { method, headers, body });
}

function handlerFor(mod: Record<string, unknown>, method: string): Handler {
  const handler = mod[method];
  if (typeof handler !== "function") throw new Error(`no ${method} export`);
  return handler as Handler;
}

describe("admin-only settings routes return 403 for non-admin roles", () => {
  for (const route of ADMIN_ROUTES) {
    for (const method of route.methods) {
      it(`${method} ${route.path} is 403 for a household_member and family_manager`, async () => {
        const handler = handlerFor(route.mod, method);
        for (const role of ["household_member", "family_manager"] as const) {
          const token = await tokenFor(role);
          const res = await handler(call(route.path, method, token));
          expect(res.status, `${role} on ${method} ${route.path}`).toBe(403);
          const body = await res.json();
          expect(body.data).toBeNull();
          expect(body.error.code).toBe("FORBIDDEN");
        }
      });
    }
  }
});

describe("admin-only settings routes: auth failure", () => {
  it("returns 401 without a token before the role check runs", async () => {
    const res = await settingsRoute.GET(call("/api/settings", "GET"));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("returns 401 for a token that does not verify", async () => {
    const res = await factoryReset.POST(call("/api/settings/factory-reset", "POST", "forged.token.value"));
    expect(res.status).toBe(401);
  });
});

describe("admin-only settings routes: admin passes the role check", () => {
  it("lets an admin read settings and keeps sensitive keys out of the response", async () => {
    const token = await tokenFor("admin");
    const res = await settingsRoute.GET(call("/api/settings", "GET", token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(Object.keys(body.data)).not.toContain(SETTING_KEYS.KIDS_MODE_PIN_HASH);
  });

  it("factory reset: an admin with an invalid body gets 400, so the role check passed without running a reset", async () => {
    // Validation fails before runFactoryReset is called, so the database is untouched. Never send a valid body here.
    const token = await tokenFor("admin");
    const res = await factoryReset.POST(call("/api/settings/factory-reset", "POST", token));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a household_timezone that is not an IANA zone, before writing anything", async () => {
    const token = await tokenFor("admin");
    const res = await settingsRoute.PATCH(
      new NextRequest("http://localhost/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ household_timezone: "Mars/Olympus_Mons" }),
      }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("validates update_check_enabled and blocks raw writes to update_check_state", async () => {
    const token = await tokenFor("admin");
    const badToggle = await settingsRoute.PATCH(
      new NextRequest("http://localhost/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ [SETTING_KEYS.UPDATE_CHECK_ENABLED]: "yes" }),
      }),
    );
    expect(badToggle.status).toBe(400);

    const badState = await settingsRoute.PATCH(
      new NextRequest("http://localhost/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ [SETTING_KEYS.UPDATE_CHECK_STATE]: "{}" }),
      }),
    );
    expect(badState.status).toBe(400);
  });
});
