import { normalizePairingCode, type DeviceRequest, type DeviceRequestStarted } from "@home-cms/shared";
import {
  createPendingDevice,
  generateOpaqueToken,
  generatePairingCode,
  hashDeviceSecret,
  pairDevice,
  PAIRING_TTL_MS,
  type PairDeviceResult,
  type SerializedDevice,
} from "@/lib/auth/devices";
import { clientAddress } from "@/lib/auth/kids-pin";

// The other way to set up a kitchen screen: the tablet asks, and a signed-in parent approves it. The tablet shows a code,
// which only says which request is meant, and keeps a secret, which collects the access. So a photo of the tablet's screen
// is worth nothing without a login that may approve it.
//
// In memory, like the wrong codes in pair-limit.ts: one container, short-lived, and after a restart the tablet asks again.
// Anyone on the network can ask, so the number is limited, and nothing is stored in the database until a parent approves. The
// address can be forged, so someone on the network can still use up every place for a while. A setup code works then too.
export const PAIR_REQUEST_LIMITS = { perAddress: 5, total: 50 } as const;
/** How long a tablet can collect its access again, in case the answer got lost on the way. */
const COLLECT_AGAIN_MS = 60_000;

interface PairRequest {
  code: string;
  secretHash: string;
  address: string;
  deviceLabel: string;
  expiresAt: number;
  /** Set once approved: what the tablet's secret is exchanged for. */
  linkToken: string | null;
  /** Set once the tablet has collected its access. */
  collected: PairDeviceResult | null;
}

const globalKey = Symbol.for("home-cms.pairRequests");
const store = globalThis as unknown as Record<symbol, PairRequest[] | undefined>;

/** The requests that haven't expired, oldest first. */
function requests(): PairRequest[] {
  const fresh = (store[globalKey] ?? []).filter((request) => request.expiresAt > Date.now());
  store[globalKey] = fresh;
  return fresh;
}

function forget(request: PairRequest) {
  store[globalKey] = requests().filter((other) => other !== request);
}

function waiting(code: string): PairRequest | undefined {
  const wanted = normalizePairingCode(code);
  return requests().find((request) => request.code === wanted && !request.linkToken);
}

/** What kind of device a browser says it runs on, for a parent to compare with the tablet in front of them. */
export function describeDevice(userAgent: string | null): string {
  const ua = userAgent ?? "";
  if (/iPad/.test(ua)) return "iPad";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/\bSilk\/|\bKF[A-Z]{2,}/.test(ua)) return "Amazon Fire tablet";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  if (/Macintosh/.test(ua)) return "iPad or Mac"; // an iPad's browser asks for desktop sites, and says it is a Mac
  if (/Windows/.test(ua)) return "Windows computer";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Linux/.test(ua)) return "Linux computer";
  return "Unknown device";
}

/** Null when too many tablets are asking at once. */
export function startPairRequest(headers: Headers): DeviceRequestStarted | null {
  const address = clientAddress(headers);
  // Each reload of the page asks again, so a tablet's own oldest request makes way.
  const own = requests().filter((request) => request.address === address && !request.linkToken);
  if (own.length >= PAIR_REQUEST_LIMITS.perAddress) forget(own[0]!);
  const all = requests();
  if (all.length >= PAIR_REQUEST_LIMITS.total) return null;

  let code = generatePairingCode();
  while (all.some((request) => request.code === code)) code = generatePairingCode();
  const secret = generateOpaqueToken();
  const expiresAt = Date.now() + PAIRING_TTL_MS;
  all.push({
    code,
    secretHash: hashDeviceSecret(secret),
    address,
    deviceLabel: describeDevice(headers.get("user-agent")),
    expiresAt,
    linkToken: null,
    collected: null,
  });
  return { code, secret, expiresAt: new Date(expiresAt).toISOString() };
}

/** The tablet that shows this code, or null if none is waiting with it. */
export function findPairRequest(code: string): DeviceRequest | null {
  const request = waiting(code);
  if (!request) return null;
  return { code: request.code, deviceLabel: request.deviceLabel, expiresAt: new Date(request.expiresAt).toISOString() };
}

/** Adds the screen, which the tablet then collects. Null if none is waiting with this code. */
export function approvePairRequest(
  code: string,
  screen: { name: string; addedByMemberId: string | null; addedByName: string | null },
): SerializedDevice | null {
  const request = waiting(code);
  if (!request) return null;
  const created = createPendingDevice(screen);
  request.linkToken = created.linkToken;
  request.expiresAt = Date.parse(created.expiresAt);
  return created.device;
}

/** The screen's access if a parent has approved it, "waiting" if not yet, or null if the tablet has to ask again. */
export function claimPairRequest(secret: string): PairDeviceResult | "waiting" | null {
  const secretHash = hashDeviceSecret(secret);
  const request = requests().find((other) => other.secretHash === secretHash);
  if (!request) return null;
  if (!request.linkToken) return "waiting";
  if (!request.collected) {
    request.collected = pairDevice({ token: request.linkToken });
    request.expiresAt = Date.now() + COLLECT_AGAIN_MS;
  }
  return request.collected;
}

/** For tests. */
export function resetPairRequests() {
  store[globalKey] = undefined;
}
