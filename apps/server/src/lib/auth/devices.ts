import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import {
  DEVICE_PAIRING_CODE_LENGTH,
  DEVICE_PAIRING_TTL_MINUTES,
  type DeviceStatus,
} from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { devices, devicePairingCodes, familyMembers, type Device } from "@/lib/db/schema";

export const DEVICE_COOKIE_NAME = "deviceToken";
export const DEVICE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year
export const PAIRING_TTL_MS = DEVICE_PAIRING_TTL_MINUTES * 60 * 1000;
const LAST_SEEN_THROTTLE_MS = 60 * 1000;

// Crockford Base32 excludes I, L, O, and U to avoid visual confusion when typing a code.
const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function hashDeviceSecret(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function generatePairingCode(length = DEVICE_PAIRING_CODE_LENGTH): string {
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    // 256 is an exact multiple of 32, so modulo introduces no bias.
    code += CROCKFORD_ALPHABET[bytes[i]! % 32];
  }
  return code;
}

export function formatPairingCode(code: string): string {
  const clean = normalizePairingCode(code);
  if (clean.length === 6) return `${clean.slice(0, 3)}-${clean.slice(3)}`;
  return clean;
}

export function normalizePairingCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString("hex");
}

export interface SerializedDevice {
  id: string;
  name: string;
  addedByMemberId: string | null;
  addedByName: string | null;
  lastSeenAt: string | null;
  createdAt: string | null;
  revokedAt: string | null;
  status: DeviceStatus;
  pendingExpiresAt: string | null;
}

export function deriveDeviceStatus(
  device: Pick<Device, "tokenHash" | "revokedAt">,
  latestCode: { expiresAt: string; consumedAt: string | null } | null,
  nowMs = Date.now(),
): { status: DeviceStatus; pendingExpiresAt: string | null } {
  if (device.revokedAt) {
    return { status: "revoked", pendingExpiresAt: null };
  }
  if (device.tokenHash) {
    return { status: "paired", pendingExpiresAt: null };
  }
  if (latestCode && !latestCode.consumedAt && new Date(latestCode.expiresAt).getTime() > nowMs) {
    return { status: "pending", pendingExpiresAt: latestCode.expiresAt };
  }
  return { status: "expired", pendingExpiresAt: null };
}

export async function listDevices(): Promise<SerializedDevice[]> {
  const [allDevices, allMembers, allCodes] = await Promise.all([
    db.select().from(devices).orderBy(desc(devices.createdAt)),
    db.select({ id: familyMembers.id, name: familyMembers.name }).from(familyMembers),
    db.select().from(devicePairingCodes).orderBy(desc(devicePairingCodes.createdAt)),
  ]);

  const memberNameById = new Map(allMembers.map((m) => [m.id, m.name]));
  const latestCodeByDevice = new Map<string, (typeof allCodes)[number]>();
  for (const code of allCodes) {
    if (!latestCodeByDevice.has(code.deviceId)) {
      latestCodeByDevice.set(code.deviceId, code);
    }
  }

  const nowMs = Date.now();
  return allDevices.map((d) => {
    const latestCode = latestCodeByDevice.get(d.id) ?? null;
    const { status, pendingExpiresAt } = deriveDeviceStatus(d, latestCode, nowMs);
    return {
      id: d.id,
      name: d.name,
      addedByMemberId: d.addedByMemberId,
      addedByName: d.addedByMemberId ? (memberNameById.get(d.addedByMemberId) ?? null) : null,
      lastSeenAt: d.lastSeenAt,
      createdAt: d.createdAt,
      revokedAt: d.revokedAt,
      status,
      pendingExpiresAt,
    };
  });
}

export interface CreatedPendingDevice {
  device: SerializedDevice;
  code: string;
  linkToken: string;
  expiresAt: string;
}

export function createPendingDevice(input: {
  name: string;
  addedByMemberId: string | null;
  addedByName?: string | null;
}): CreatedPendingDevice {
  const deviceId = randomUUID();
  const codeId = randomUUID();
  const rawCode = generatePairingCode();
  const linkToken = generateOpaqueToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PAIRING_TTL_MS).toISOString();
  const createdAt = now.toISOString();

  db.transaction((tx) => {
    tx.insert(devices)
      .values({
        id: deviceId,
        name: input.name,
        tokenHash: null,
        addedByMemberId: input.addedByMemberId,
        lastSeenAt: null,
        revokedAt: null,
        createdAt,
      })
      .run();

    tx.insert(devicePairingCodes)
      .values({
        id: codeId,
        deviceId,
        codeHash: hashDeviceSecret(rawCode),
        linkTokenHash: hashDeviceSecret(linkToken),
        expiresAt,
        consumedAt: null,
        createdAt,
      })
      .run();
  });

  return {
    device: {
      id: deviceId,
      name: input.name,
      addedByMemberId: input.addedByMemberId,
      addedByName: input.addedByName ?? null,
      lastSeenAt: null,
      createdAt,
      revokedAt: null,
      status: "pending",
      pendingExpiresAt: expiresAt,
    },
    code: rawCode,
    linkToken,
    expiresAt,
  };
}

export interface PairDeviceResult {
  device: {
    id: string;
    name: string;
    lastSeenAt: string | null;
    createdAt: string | null;
  };
  deviceToken: string;
}

/**
 * Atomically consumes a short-lived pairing code or link token and issues a
 * long-lived device cookie token. Only SHA-256 hashes are read/written in DB.
 * Returns null if the code/token is unknown, expired, already used, or the
 * target device was revoked or already paired.
 */
export function pairDevice(input: { code?: string; token?: string }): PairDeviceResult | null {
  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();

  const normalizedCode = input.code ? normalizePairingCode(input.code) : undefined;
  const trimmedToken = input.token?.trim();

  if (!normalizedCode && !trimmedToken) return null;

  return db.transaction((tx) => {
    const codeRow = trimmedToken
      ? tx
          .select()
          .from(devicePairingCodes)
          .where(eq(devicePairingCodes.linkTokenHash, hashDeviceSecret(trimmedToken)))
          .get()
      : tx
          .select()
          .from(devicePairingCodes)
          .where(eq(devicePairingCodes.codeHash, hashDeviceSecret(normalizedCode!)))
          .get();

    if (!codeRow) return null;
    if (codeRow.consumedAt) return null;
    if (new Date(codeRow.expiresAt).getTime() <= nowMs) return null;

    const device = tx
      .select()
      .from(devices)
      .where(eq(devices.id, codeRow.deviceId))
      .get();

    if (!device || device.revokedAt || device.tokenHash) return null;

    // Conditional update guarantees single-use even under concurrent requests.
    const consumed = tx
      .update(devicePairingCodes)
      .set({ consumedAt: nowIso })
      .where(and(eq(devicePairingCodes.id, codeRow.id), isNull(devicePairingCodes.consumedAt)))
      .run();

    if (consumed.changes !== 1) return null;

    const rawDeviceToken = generateOpaqueToken();
    const updated = tx
      .update(devices)
      .set({
        tokenHash: hashDeviceSecret(rawDeviceToken),
        lastSeenAt: nowIso,
      })
      .where(and(eq(devices.id, device.id), isNull(devices.revokedAt), isNull(devices.tokenHash)))
      .run();

    if (updated.changes !== 1) {
      throw new Error("Device state changed during pairing");
    }

    return {
      device: {
        id: device.id,
        name: device.name,
        lastSeenAt: nowIso,
        createdAt: device.createdAt,
      },
      deviceToken: rawDeviceToken,
    };
  });
}

export async function authenticateDeviceToken(rawToken: string): Promise<Device | null> {
  if (!rawToken) return null;
  const tokenHash = hashDeviceSecret(rawToken);
  const device = await db.query.devices.findFirst({
    where: and(eq(devices.tokenHash, tokenHash), isNull(devices.revokedAt)),
  });
  if (!device) return null;

  const lastSeenMs = device.lastSeenAt ? new Date(device.lastSeenAt).getTime() : 0;
  if (!Number.isFinite(lastSeenMs) || Date.now() - lastSeenMs > LAST_SEEN_THROTTLE_MS) {
    const nowIso = new Date().toISOString();
    await db
      .update(devices)
      .set({ lastSeenAt: nowIso })
      .where(eq(devices.id, device.id));
    return { ...device, lastSeenAt: nowIso };
  }

  return device;
}

export async function revokeDevice(id: string): Promise<{ id: string; revokedAt: string } | null> {
  const existing = await db.query.devices.findFirst({
    where: eq(devices.id, id),
    columns: { id: true, revokedAt: true },
  });
  if (!existing) return null;

  const revokedAt = existing.revokedAt ?? new Date().toISOString();

  db.transaction((tx) => {
    tx.update(devices)
      .set({ revokedAt, tokenHash: null })
      .where(eq(devices.id, id))
      .run();

    tx.delete(devicePairingCodes)
      .where(and(eq(devicePairingCodes.deviceId, id), isNull(devicePairingCodes.consumedAt)))
      .run();
  });

  return { id, revokedAt };
}
