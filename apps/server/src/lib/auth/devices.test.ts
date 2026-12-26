import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

const tempDir = mkdtempSync(join(tmpdir(), "home-cms-devices-test-"));
const testDbPath = join(tempDir, "test.db");
vi.stubEnv("DATABASE_PATH", testDbPath);
vi.stubEnv("JWT_SECRET", "test-jwt-secret-for-devices-tests-0000000");

const { sqlite, db } = await import("@/lib/db/client");
const { updateDatabase } = await import("@/lib/db/update-database");
const {
  chores,
  devices,
  devicePairingCodes,
  familyMembers,
  users,
} = await import("@/lib/db/schema");
const {
  authenticateDeviceToken,
  createPendingDevice,
  deriveDeviceStatus,
  DEVICE_COOKIE_NAME,
  formatPairingCode,
  generatePairingCode,
  hashDeviceSecret,
  listDevices,
  normalizePairingCode,
  pairDevice,
  revokeDevice,
} = await import("./devices");
const { requireAuth, requireAuthOrDevice } = await import("./middleware");
const { GET: getDevicesRoute, POST: createDeviceRoute } = await import("@/app/api/devices/route");
const { POST: pairDeviceRoute } = await import("@/app/api/devices/pair/route");
const { GET: getSettingsRoute } = await import("@/app/api/settings/route");
const { GET: getUsersRoute } = await import("@/app/api/users/route");
const { GET: getFamilyMembersRoute } = await import("@/app/api/family-members/route");
const { POST: completeChoreRoute } = await import("@/app/api/chores/[id]/complete/route");

beforeAll(() => {
  sqlite.pragma("foreign_keys = ON");
  updateDatabase({ sqlite, backupDir: join(tempDir, "backups") });
});

beforeEach(async () => {
  await db.delete(devicePairingCodes);
  await db.delete(devices);
  await db.delete(chores);
  await db.delete(familyMembers);
  await db.delete(users);
});

afterAll(() => {
  sqlite.close();
  rmSync(tempDir, { recursive: true, force: true });
});

function requestWithDeviceCookie(url: string, rawToken: string, init?: RequestInit): NextRequest {
  const headers = new Headers(init?.headers);
  headers.set("cookie", `${DEVICE_COOKIE_NAME}=${rawToken}`);
  return new NextRequest(url, {
    ...init,
    headers,
    signal: init?.signal ?? undefined,
  });
}

describe("devices pairing & hashing", () => {
  it("generates 6-char Crockford Base32 codes and normalizes ambiguous chars", () => {
    for (let i = 0; i < 20; i++) {
      const code = generatePairingCode();
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/);
      expect(formatPairingCode(code)).toMatch(/^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$/);
    }
    expect(normalizePairingCode("o i-l 1 0 a")).toBe("01110A");
  });

  it("stores only SHA-256 hashes for pairing codes, link tokens, and device tokens", async () => {
    const created = createPendingDevice({ name: "Kitchen tablet", addedByMemberId: null });
    const [codeRow] = await db
      .select()
      .from(devicePairingCodes)
      .where(eq(devicePairingCodes.deviceId, created.device.id));

    expect(codeRow).toBeDefined();
    expect(codeRow!.codeHash).toBe(hashDeviceSecret(created.code));
    expect(codeRow!.codeHash).not.toContain(created.code);
    expect(codeRow!.linkTokenHash).toBe(hashDeviceSecret(created.linkToken));
    expect(codeRow!.linkTokenHash).not.toContain(created.linkToken);

    const paired = pairDevice({ code: formatPairingCode(created.code) });
    expect(paired).not.toBeNull();

    const [deviceRow] = await db.select().from(devices).where(eq(devices.id, created.device.id));
    expect(deviceRow!.tokenHash).toBe(hashDeviceSecret(paired!.deviceToken));
    expect(deviceRow!.tokenHash).not.toContain(paired!.deviceToken);
  });

  it("consumes pairing codes and link tokens atomically exactly once", () => {
    const createdByCode = createPendingDevice({ name: "Fridge", addedByMemberId: null });
    const first = pairDevice({ code: createdByCode.code });
    expect(first).not.toBeNull();
    // Replaying either the code or the link token must fail.
    expect(pairDevice({ code: createdByCode.code })).toBeNull();
    expect(pairDevice({ token: createdByCode.linkToken })).toBeNull();

    const createdByToken = createPendingDevice({ name: "Hallway", addedByMemberId: null });
    const firstToken = pairDevice({ token: createdByToken.linkToken });
    expect(firstToken).not.toBeNull();
    expect(pairDevice({ token: createdByToken.linkToken })).toBeNull();
    expect(pairDevice({ code: createdByToken.code })).toBeNull();
  });

  it("rejects expired pairing codes", async () => {
    const created = createPendingDevice({ name: "Old tablet", addedByMemberId: null });
    await db
      .update(devicePairingCodes)
      .set({ expiresAt: new Date(Date.now() - 1000).toISOString() })
      .where(eq(devicePairingCodes.deviceId, created.device.id));

    expect(pairDevice({ code: created.code })).toBeNull();
    expect(pairDevice({ token: created.linkToken })).toBeNull();

    const all = await listDevices();
    expect(all[0]?.status).toBe("expired");
  });

  it("revokes paired and pending devices immediately", async () => {
    const created = createPendingDevice({ name: "Island screen", addedByMemberId: null });
    const paired = pairDevice({ code: created.code })!;

    expect(await authenticateDeviceToken(paired.deviceToken)).not.toBeNull();

    const revoked = await revokeDevice(created.device.id);
    expect(revoked?.id).toBe(created.device.id);
    expect(await authenticateDeviceToken(paired.deviceToken)).toBeNull();

    const pending = createPendingDevice({ name: "Pending screen", addedByMemberId: null });
    await revokeDevice(pending.device.id);
    expect(pairDevice({ code: pending.code })).toBeNull();
    const remainingCodes = await db
      .select()
      .from(devicePairingCodes)
      .where(eq(devicePairingCodes.deviceId, pending.device.id));
    expect(remainingCodes).toHaveLength(0);
  });

  it("derives status accurately", () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    const past = new Date(Date.now() - 60_000).toISOString();
    expect(deriveDeviceStatus({ tokenHash: "abc", revokedAt: "2026-01-01" }, null).status).toBe("revoked");
    expect(deriveDeviceStatus({ tokenHash: "abc", revokedAt: null }, null).status).toBe("paired");
    expect(deriveDeviceStatus({ tokenHash: null, revokedAt: null }, { expiresAt: future, consumedAt: null }).status).toBe("pending");
    expect(deriveDeviceStatus({ tokenHash: null, revokedAt: null }, { expiresAt: past, consumedAt: null }).status).toBe("expired");
  });
});

describe("devices foreign key onDelete behavior", () => {
  it("sets devices.added_by_member_id to NULL when family_member is deleted (ON DELETE SET NULL)", async () => {
    const memberId = randomUUID();
    await db.insert(familyMembers).values({
      id: memberId,
      name: "Parent",
      isKid: 0,
      avatarColor: "#2f6f4e",
    });

    const created = createPendingDevice({ name: "Kitchen", addedByMemberId: memberId });
    const paired = pairDevice({ code: created.code })!;

    await db.delete(familyMembers).where(eq(familyMembers.id, memberId));

    const [deviceRow] = await db.select().from(devices).where(eq(devices.id, created.device.id));
    expect(deviceRow).toBeDefined();
    expect(deviceRow!.addedByMemberId).toBeNull();
    expect(await authenticateDeviceToken(paired.deviceToken)).not.toBeNull();
  });

  it("cascades delete to device_pairing_codes when device is deleted (ON DELETE CASCADE)", async () => {
    const created = createPendingDevice({ name: "Temp", addedByMemberId: null });
    const before = await db
      .select()
      .from(devicePairingCodes)
      .where(eq(devicePairingCodes.deviceId, created.device.id));
    expect(before).toHaveLength(1);

    await db.delete(devices).where(eq(devices.id, created.device.id));

    const after = await db
      .select()
      .from(devicePairingCodes)
      .where(eq(devicePairingCodes.deviceId, created.device.id));
    expect(after).toHaveLength(0);
  });
});

describe("devices security model (deny-by-default)", () => {
  it("refuses device cookies on requireAuth and allows them on requireAuthOrDevice", async () => {
    const created = createPendingDevice({ name: "Wall tablet", addedByMemberId: null });
    const paired = pairDevice({ code: created.code })!;

    const deniedReq = requestWithDeviceCookie("http://localhost:3000/api/settings", paired.deviceToken);
    const denied = await requireAuth(deniedReq);
    expect(denied).toBeInstanceOf(Response);
    expect((denied as Response).status).toBe(401);

    const allowed = await requireAuthOrDevice(deniedReq);
    expect(allowed).not.toBeInstanceOf(Response);
    expect(allowed).toMatchObject({ kind: "device", device: { id: created.device.id } });

    // An invalid Authorization header must NOT fall back to the device cookie.
    const badBearerReq = new NextRequest("http://localhost:3000/api/recipes", {
      headers: {
        authorization: "Bearer invalid-token",
        cookie: `${DEVICE_COOKIE_NAME}=${paired.deviceToken}`,
      },
    });
    const badBearerRes = await requireAuthOrDevice(badBearerReq);
    expect(badBearerRes).toBeInstanceOf(Response);
    expect((badBearerRes as Response).status).toBe(401);
  });

  it("denies device cookies on settings, users, and device management endpoints", async () => {
    const created = createPendingDevice({ name: "Kiosk", addedByMemberId: null });
    const paired = pairDevice({ code: created.code })!;

    const settingsRes = await getSettingsRoute(
      requestWithDeviceCookie("http://localhost:3000/api/settings", paired.deviceToken),
    );
    expect(settingsRes.status).toBe(401);

    const usersRes = await getUsersRoute(
      requestWithDeviceCookie("http://localhost:3000/api/users", paired.deviceToken),
    );
    expect(usersRes.status).toBe(401);

    const listDevicesRes = await getDevicesRoute(
      requestWithDeviceCookie("http://localhost:3000/api/devices", paired.deviceToken),
    );
    expect(listDevicesRes.status).toBe(401);

    const createDeviceRes = await createDeviceRoute(
      requestWithDeviceCookie("http://localhost:3000/api/devices", paired.deviceToken, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Rogue" }),
      }),
    );
    expect(createDeviceRes.status).toBe(401);
  });

  it("allows device cookies on approved screen routes and sets HttpOnly cookies on pair", async () => {
    const created = createPendingDevice({ name: "Counter display", addedByMemberId: null });

    const pairRes = await pairDeviceRoute(
      new NextRequest("http://localhost:3000/api/devices/pair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: created.code }),
      }),
    );
    expect(pairRes.status).toBe(200);
    const setCookie = pairRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${DEVICE_COOKIE_NAME}=`);
    expect(setCookie).toContain("kiosk_mode=1");
    expect(setCookie.toLowerCase()).toContain("httponly");

    const tokenMatch = new RegExp(`${DEVICE_COOKIE_NAME}=([^;]+)`).exec(setCookie);
    expect(tokenMatch?.[1]).toBeTruthy();
    const rawToken = tokenMatch![1]!;

    // Replay must fail with 401.
    const replayRes = await pairDeviceRoute(
      new NextRequest("http://localhost:3000/api/devices/pair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: created.code }),
      }),
    );
    expect(replayRes.status).toBe(401);

    // Approved read route works.
    const membersRes = await getFamilyMembersRoute(
      requestWithDeviceCookie("http://localhost:3000/api/family-members", rawToken),
    );
    expect(membersRes.status).toBe(200);

    // Chore completion requires explicit memberId.
    const choreId = randomUUID();
    const memberId = randomUUID();
    await db.insert(familyMembers).values({
      id: memberId,
      name: "Kid",
      isKid: 1,
      avatarColor: "#2f6f4e",
    });
    await db.insert(chores).values({
      id: choreId,
      name: "Wipe table",
      pointsValue: 5,
    });

    const missingMemberRes = await completeChoreRoute(
      requestWithDeviceCookie(
        `http://localhost:3000/api/chores/${choreId}/complete`,
        rawToken,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({}),
        },
      ),
      { params: Promise.resolve({ id: choreId }) },
    );
    expect(missingMemberRes.status).toBe(400);

    const completeRes = await completeChoreRoute(
      requestWithDeviceCookie(
        `http://localhost:3000/api/chores/${choreId}/complete`,
        rawToken,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ memberId }),
        },
      ),
      { params: Promise.resolve({ id: choreId }) },
    );
    expect(completeRes.status).toBe(201);
  });
});
