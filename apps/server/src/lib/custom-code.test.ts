import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { CUSTOM_CODE_MAX_LENGTH } from "@home-cms/shared";
import { signAccessToken } from "@/lib/auth/jwt";
import { db } from "@/lib/db/client";
import { factoryResetDataOnly, factoryResetFull } from "@/lib/db/factory-reset";
import { SETTING_KEYS, settings, users } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { proxy } from "@/proxy";
import { GET, PATCH } from "@/app/api/settings/route";
import { CUSTOM_CODE_HEADER, getCustomCode } from "./custom-code";

const CODE = '<script>window.answer = "</div>" + 42</script><style>body { color: red }</style>';

/** The code a page gets, through the proxy as in a real request. */
async function codeOn(path: string, headers: Record<string, string> = {}, signedIn = true) {
  const response = await proxy(new NextRequest(`http://localhost${path}`, { headers }));
  // How Next hands changed request headers to the page.
  const passedOn = response.headers.get(`x-middleware-request-${CUSTOM_CODE_HEADER}`) ?? "";
  return getCustomCode(new Headers({ [CUSTOM_CODE_HEADER]: passedOn }), async () => signedIn);
}

async function tokenFor(role: string) {
  const id = randomUUID();
  await db.insert(users).values({ id, name: role, username: `code-${id.slice(0, 8)}`, passwordHash: "x", role });
  return signAccessToken(id);
}

const request = (method: string, token?: string, body?: unknown) =>
  new NextRequest("http://localhost/api/settings", {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeEach(() => setSetting(SETTING_KEYS.CUSTOM_CODE, CODE));
afterEach(async () => {
  vi.unstubAllEnvs();
  await db.delete(settings).where(eq(settings.key, SETTING_KEYS.CUSTOM_CODE));
});

describe("where custom code loads", () => {
  it.each(["/", "/dashboard", "/recipes/abc", "/settings-guide", "/no-such-page"])("loads unchanged on %s", async (path) => {
    expect(await codeOn(path)).toBe(CODE);
  });

  it("loads in kiosk mode", async () => {
    expect(await codeOn("/dashboard", { cookie: "kiosk_mode=1" })).toBe(CODE);
  });

  it("is never sent to someone who isn't signed in", async () => {
    expect(await codeOn("/no-such-page", {}, false)).toBeNull();
    // The proxy doesn't run on /login, so a request can ask for the code there.
    expect(await getCustomCode(new Headers({ [CUSTOM_CODE_HEADER]: "1" }), async () => false)).toBeNull();
  });

  it.each(["/login", "/setup", "/pair", "/settings", "/settings/", "/forgot-password", "/reset-password"])(
    "never loads on %s",
    async (path) => {
      expect(await codeOn(path)).toBeNull();
    },
  );

  it("loads nowhere with DISABLE_CUSTOM_CODE, and stays saved", async () => {
    for (const value of ["1", "true"]) {
      vi.stubEnv("DISABLE_CUSTOM_CODE", value);
      expect(await codeOn("/dashboard")).toBeNull();
    }
    vi.stubEnv("DISABLE_CUSTOM_CODE", "");
    expect(await codeOn("/dashboard")).toBe(CODE);
  });

  it("adds nothing when the box is empty", async () => {
    await setSetting(SETTING_KEYS.CUSTOM_CODE, "");
    expect(await codeOn("/dashboard")).toBeNull();
  });
});

describe("who can read and change custom code", () => {
  it("is only an admin", async () => {
    for (const token of [undefined, await tokenFor("household_member"), await tokenFor("family_manager")]) {
      for (const res of [await GET(request("GET", token)), await PATCH(request("PATCH", token, { custom_code: "<script>1</script>" }))]) {
        expect(res.status).toBe(token ? 403 : 401);
        expect(await res.text()).not.toContain("window.answer");
      }
    }
    expect(await getSetting(SETTING_KEYS.CUSTOM_CODE)).toBe(CODE);

    const admin = await tokenFor("admin");
    const code = "<script>\n  hello()\n</script>";
    expect((await PATCH(request("PATCH", admin, { custom_code: code }))).status).toBe(200);
    expect((await (await GET(request("GET", admin))).json()).data.custom_code).toBe(code);
  });

  it("refuses code over the size limit, and saves nothing else with it", async () => {
    const admin = await tokenFor("admin");
    const before = await getSetting(SETTING_KEYS.HOUSEHOLD_NAME);
    const body = { household_name: "Changed", custom_code: "x".repeat(CUSTOM_CODE_MAX_LENGTH + 1) };
    const res = await PATCH(request("PATCH", admin, body));
    expect(res.status).toBe(400);
    expect((await res.json()).error.message).toMatch(/at most 50000 characters/);
    expect(await getSetting(SETTING_KEYS.CUSTOM_CODE)).toBe(CODE);
    expect(await getSetting(SETTING_KEYS.HOUSEHOLD_NAME)).toBe(before);
    const longest = "x".repeat(CUSTOM_CODE_MAX_LENGTH);
    expect((await PATCH(request("PATCH", admin, { custom_code: longest }))).status).toBe(200);
  });
});

describe("resets", () => {
  it("keep it when only household data is deleted, and remove it in a full reset", async () => {
    await factoryResetDataOnly();
    expect(await getSetting(SETTING_KEYS.CUSTOM_CODE)).toBe(CODE);
    await factoryResetFull();
    expect(await getSetting(SETTING_KEYS.CUSTOM_CODE)).toBeNull();
  });
});
