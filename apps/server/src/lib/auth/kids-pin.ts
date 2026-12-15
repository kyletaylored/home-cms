import bcrypt from "bcryptjs";
import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";
import { err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Shared by /api/auth/verify-pin and every bank-transaction write (redeem,
// payout) — "cash out" on the shared kiosk display needs the same PIN gate
// as exiting Kids Mode, not a separate role check.
//
// The PIN can be as short as 4 digits, so wrong attempts are rate limited
// at two levels:
//
// - Per device: a bucket keyed by login + client address. A kid mashing the
//   PIN pad on one tablet locks out that tablet only, not the parent's phone
//   on the same shared kiosk login.
// - Per household: one bucket for every wrong attempt. The PIN is a single
//   household secret, so this is the actual brute-force bound. It is sized
//   so that one device can't reach it on its own (the device bucket's
//   escalating lockouts cap that device at roughly 10 attempts in a window).
//
// Each repeated lockout doubles that bucket's lockout, up to a cap, so a
// sustained guessing run slows to about 20 attempts a day (one household
// window per 24h lockout). A correct PIN clears the device bucket and the
// household's recent failures, but not the household's lockout history —
// otherwise a parent's routine unlock would put a slow, ongoing guessing run
// back on the fast early schedule. That history decays after a full day with
// no failures and no lockout. Setting a new PIN clears everything (see
// POST /api/settings/kids-pin).
//
// State lives in memory, not SQLite: this is a single-container app, the
// counters are short-lived, and restarting the server to clear a lockout is
// an acceptable escape hatch for whoever controls the host. A locked bucket
// rejects every attempt, the correct PIN included, without running bcrypt,
// so lockout responses leak nothing about the PIN.

export const PIN_LIMITS = {
  windowMs: 15 * 60_000,
  device: { maxFailures: 5, baseLockMs: 5 * 60_000, maxLockMs: 60 * 60_000 },
  household: { maxFailures: 20, baseLockMs: 15 * 60_000, maxLockMs: 24 * 60 * 60_000 },
  // A bucket that has gone this long with no failure — counted from the end
  // of its last lockout, not the failure that started it — forgets its
  // lockout history, so an honest typo next week starts at the base lockout.
  historyResetMs: 24 * 60 * 60_000,
} as const;

type BucketLimits = { maxFailures: number; baseLockMs: number; maxLockMs: number };

interface Bucket {
  failures: number[]; // timestamps of wrong attempts inside the window
  lockedUntil: number;
  lockouts: number; // consecutive lockouts, drives the backoff
  lastFailureAt: number;
}

interface LimiterState {
  devices: Map<string, Bucket>;
  household: Bucket;
}

function emptyBucket(): Bucket {
  return { failures: [], lockedUntil: 0, lockouts: 0, lastFailureAt: 0 };
}

// globalThis so every route bundle (and dev-mode HMR reloads) shares one
// counter instead of each getting its own copy of this module's state.
const globalKey = Symbol.for("home-cms.kidsPinLimiter");
function state(): LimiterState {
  const g = globalThis as unknown as Record<symbol, LimiterState | undefined>;
  let s = g[globalKey];
  if (!s) {
    s = { devices: new Map(), household: emptyBucket() };
    g[globalKey] = s;
  }
  return s;
}

const MAX_TRACKED_DEVICES = 1000;

function prune(bucket: Bucket, now: number) {
  bucket.failures = bucket.failures.filter((t) => now - t < PIN_LIMITS.windowMs);
  const idleSince = Math.max(bucket.lastFailureAt, bucket.lockedUntil);
  if (bucket.lockouts > 0 && bucket.lockedUntil <= now && now - idleSince >= PIN_LIMITS.historyResetMs) {
    bucket.lockouts = 0;
  }
}

function isIdle(bucket: Bucket, now: number) {
  return bucket.lockedUntil <= now && bucket.failures.length === 0 && bucket.lockouts === 0;
}

// Returns the bucket's lock state from before this failure if the failure
// locked it, so a pre-charged attempt that turns out correct can undo it.
function recordFailure(bucket: Bucket, limits: BucketLimits, now: number) {
  bucket.failures.push(now);
  bucket.lastFailureAt = now;
  if (bucket.failures.length >= limits.maxFailures) {
    const before = { lockedUntil: bucket.lockedUntil, lockouts: bucket.lockouts };
    const lockMs = Math.min(limits.baseLockMs * 2 ** bucket.lockouts, limits.maxLockMs);
    bucket.lockedUntil = now + lockMs;
    bucket.lockouts += 1;
    bucket.failures = [];
    return before;
  }
  return null;
}

function deviceBucket(s: LimiterState, key: string, now: number): Bucket {
  let bucket = s.devices.get(key);
  if (!bucket) {
    if (s.devices.size >= MAX_TRACKED_DEVICES) {
      // Drop idle buckets first; if every bucket is busy (someone spraying
      // fake client addresses), the household bucket still bounds guesses.
      for (const [k, b] of s.devices) {
        prune(b, now);
        if (isIdle(b, now)) s.devices.delete(k);
      }
      if (s.devices.size >= MAX_TRACKED_DEVICES) {
        const oldest = s.devices.keys().next().value;
        if (oldest !== undefined) s.devices.delete(oldest);
      }
    }
    bucket = emptyBucket();
    s.devices.set(key, bucket);
  }
  return bucket;
}

// Best-effort client address. Behind a reverse proxy this is the proxy's
// forwarded header, which a client can forge — that only lets someone move
// between device buckets, and the household bucket still caps total guesses.
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = forwarded || headers.get("x-real-ip")?.trim() || "unknown";
  // Bounded so a forged header can't make each map key arbitrarily large.
  return address.slice(0, 64);
}

export function pinAttemptKey(userId: string, headers: Headers): string {
  return `${userId}|${clientAddress(headers)}`;
}

export type PinCheckResult =
  | { status: "ok" }
  | { status: "invalid" }
  | { status: "locked"; retryAfterSeconds: number };

export async function checkKidsModePin(pin: string, attemptKey: string): Promise<PinCheckResult> {
  const s = state();
  const now = Date.now();
  const device = deviceBucket(s, attemptKey, now);
  prune(device, now);
  prune(s.household, now);

  const lockedUntil = Math.max(device.lockedUntil, s.household.lockedUntil);
  if (lockedUntil > now) {
    return { status: "locked", retryAfterSeconds: Math.ceil((lockedUntil - now) / 1000) };
  }

  // Count the attempt as a failure *before* awaiting bcrypt, and undo it on
  // success. Otherwise a burst of parallel requests would all pass the lock
  // check above before any of them had been recorded.
  recordFailure(device, PIN_LIMITS.device, now);
  const household = s.household;
  const householdBeforeLock = recordFailure(household, PIN_LIMITS.household, now);

  const hash = await getSetting(SETTING_KEYS.KIDS_MODE_PIN_HASH);
  // No PIN configured counts as a wrong attempt — do not reveal that fact to the caller.
  const valid = hash ? await bcrypt.compare(pin, hash) : false;
  if (!valid) return { status: "invalid" };

  s.devices.delete(attemptKey);
  // If this (correct) attempt was the one that tripped the household lock,
  // undo that lock: a parent's right PIN must never lock everyone out.
  if (householdBeforeLock && s.household === household) {
    household.lockedUntil = householdBeforeLock.lockedUntil;
    household.lockouts = householdBeforeLock.lockouts;
  }
  s.household.failures = [];
  return { status: "ok" };
}

// The 429 every PIN-gated route returns while its caller is locked out.
export function pinLockedResponse(retryAfterSeconds: number) {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  const res = err(
    ErrorCodes.PIN_LOCKED,
    `Too many incorrect PIN attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    429,
  );
  res.headers.set("Retry-After", String(retryAfterSeconds));
  return res;
}

// Called when an admin sets a new PIN, and by tests.
export function resetKidsPinLimiter() {
  const s = state();
  s.devices.clear();
  s.household = emptyBucket();
}
