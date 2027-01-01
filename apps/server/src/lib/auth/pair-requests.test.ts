import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { Device, DeviceRequest, DeviceRequestClaim, DeviceRequestStarted } from "@home-cms/shared";

const { db } = await import("@/lib/db/client");
const { devices, devicePairingCodes, familyMembers, refreshTokens, users } = await import("@/lib/db/schema");
const { authenticateDeviceToken, DEVICE_COOKIE_NAME, removeDevice } = await import("./devices");
const { generateRefreshToken, signAccessToken, storeRefreshToken } = await import("./jwt");
const { describeDevice, PAIR_REQUEST_LIMITS, resetPairRequests } = await import("./pair-requests");
const { POST: askRoute } = await import("@/app/api/devices/requests/route");
const { POST: claimRoute } = await import("@/app/api/devices/requests/claim/route");
const { GET: findRoute } = await import("@/app/api/devices/requests/[code]/route");
const { POST: approveRoute } = await import("@/app/api/devices/requests/[code]/approve/route");

const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

function request(path: string, method: string, options: { body?: unknown; headers?: Record<string, string> } = {}) {
  return new NextRequest(`http://localhost:3000/api${path}`, {
    method,
    headers: { "content-type": "application/json", "user-agent": ANDROID, ...options.headers },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}
const params = (code: string) => ({ params: Promise.resolve({ code }) });

async function signIn(role: "admin" | "family_manager" | "member" | "child") {
  const id = randomUUID();
  await db.insert(users).values({ id, name: "Alex", username: id, passwordHash: "x", role });
  const memberId = randomUUID();
  await db.insert(familyMembers).values({ id: memberId, name: "Alex", userId: id, avatarColor: "sage" });
  return { id, memberId, headers: { authorization: `Bearer ${await signAccessToken(id)}` } };
}

async function ask(address = "192.168.1.20") {
  const res = await askRoute(request("/devices/requests", "POST", { headers: { "x-forwarded-for": address } }));
  const json = (await res.json()) as { data: DeviceRequestStarted };
  return { status: res.status, ...json.data };
}
async function claim(secret: string, cookie?: string) {
  const res = await claimRoute(request("/devices/requests/claim", "POST", { body: { secret }, headers: cookie ? { cookie } : {} }));
  const json = (await res.json()) as { data: DeviceRequestClaim | null };
  return { res, status: res.status, claimed: json.data?.status };
}
const find = (code: string, headers?: Record<string, string>) =>
  findRoute(request(`/devices/requests/${code}`, "GET", { headers }), params(code));
const approve = (code: string, headers?: Record<string, string>, name = "Kitchen tablet") =>
  approveRoute(request(`/devices/requests/${code}/approve`, "POST", { body: { name }, headers }), params(code));

beforeEach(async () => {
  resetPairRequests();
  await db.delete(devicePairingCodes);
  await db.delete(devices);
  await db.delete(refreshTokens);
  await db.delete(familyMembers);
  await db.delete(users);
});
afterEach(() => vi.useRealTimers());

describe("a tablet that asks to be a kitchen screen", () => {
  it("waits, and becomes one once a family manager approves its code", async () => {
    const { headers, memberId } = await signIn("family_manager");
    const { code, secret } = await ask();
    expect((await claim(secret)).claimed).toBe("waiting");

    const typed = `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase();
    const found = (await (await find(typed, headers)).json()) as { data: DeviceRequest };
    expect(found.data).toMatchObject({ code, deviceLabel: "Android tablet" });
    expect(found.data).not.toHaveProperty("secret");

    const approved = await approve(typed, headers);
    expect(approved.status).toBe(201);
    const { data: device } = (await approved.json()) as { data: Device };
    expect(device).toMatchObject({ name: "Kitchen tablet", addedByMemberId: memberId, addedByName: "Alex", status: "pending" });

    const { res, claimed } = await claim(secret);
    expect(claimed).toBe("paired");
    const cookie = res.cookies.get(DEVICE_COOKIE_NAME);
    expect(cookie).toMatchObject({ httpOnly: true });
    expect(res.cookies.get("kiosk_mode")?.value).toBe("1");
    expect((await authenticateDeviceToken(cookie!.value))?.id).toBe(device.id);

    // Again for a minute, in case that answer got lost. It stays the same screen, and can't be approved twice.
    const again = await claim(secret);
    expect(again.res.cookies.get(DEVICE_COOKIE_NAME)?.value).toBe(cookie!.value);
    expect((await approve(code, headers)).status).toBe(404);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 60_001 });
    expect((await claim(secret)).status).toBe(401);
    expect(await db.select().from(devices)).toHaveLength(1);
  });

  it("signs out whoever was signed in on it, but only when it is approved", async () => {
    const { id, headers } = await signIn("admin");
    const refreshToken = generateRefreshToken();
    await storeRefreshToken(refreshToken, id);
    const { code, secret } = await ask();
    await claim(secret, `refreshToken=${refreshToken}`);
    expect(await db.select().from(refreshTokens)).toHaveLength(1);
    await approve(code, headers);
    await claim(secret, `refreshToken=${refreshToken}`);
    expect(await db.select().from(refreshTokens)).toHaveLength(0);
  });

  it("can only be seen and approved by a family manager or admin", async () => {
    const { code, secret } = await ask();
    expect([(await find(code)).status, (await approve(code)).status]).toEqual([401, 401]);
    for (const role of ["member", "child"] as const) {
      const { headers } = await signIn(role);
      expect([(await find(code, headers)).status, (await approve(code, headers)).status]).toEqual([403, 403]);
    }
    expect((await claim(secret)).claimed).toBe("waiting");
    expect(await db.select().from(devices)).toHaveLength(0);
  });

  it("can't get in with the code it shows, or without a name", async () => {
    const { headers } = await signIn("admin");
    const { code, secret } = await ask();
    expect((await approve(code, headers, "  ")).status).toBe(400);
    await approve(code, headers);
    expect((await claim(code)).status).toBe(401);
    expect((await claim("")).status).toBe(400);
    expect((await claim(secret)).claimed).toBe("paired");
  });

  it("has to ask again after 10 minutes, and when the screen was removed before it got there", async () => {
    const { headers } = await signIn("admin");
    const removed = await ask();
    const { data: device } = (await (await approve(removed.code, headers)).json()) as { data: Device };
    await removeDevice(device.id);
    expect((await claim(removed.secret)).status).toBe(401);

    const late = await ask();
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 10 * 60_000 + 1 });
    expect((await claim(late.secret)).status).toBe(401);
  });

  it("is limited per address and for the whole server", async () => {
    const first = await ask();
    for (let i = 0; i < PAIR_REQUEST_LIMITS.perAddress; i++) expect((await ask()).status).toBe(201);
    expect((await claim(first.secret)).status).toBe(401); // made way for its own reloads
    for (let i = PAIR_REQUEST_LIMITS.perAddress; i < PAIR_REQUEST_LIMITS.total; i++) await ask(`10.0.0.${i}`);
    const res = await askRoute(request("/devices/requests", "POST", { headers: { "x-forwarded-for": "10.0.1.1" } }));
    expect(res.status).toBe(429);
  });
});

describe("what a tablet says it is", () => {
  it.each([
    ["Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15", "iPad"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15", "iPad or Mac"],
    [ANDROID, "Android tablet"],
    [ANDROID.replace("Chrome/140.0.0.0", "Chrome/140.0.0.0 Mobile"), "Android phone"],
    ["Mozilla/5.0 (Linux; Android 11; KFTRWI) AppleWebKit/537.36 Silk/120.1 like Chrome/120.0 Safari/537.36", "Amazon Fire tablet"],
    ["Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36", "Linux computer"],
    ["<b>curl</b>", "Unknown device"],
    [null, "Unknown device"],
  ])("%s", (userAgent, label) => {
    expect(describeDevice(userAgent)).toBe(label);
  });
});
