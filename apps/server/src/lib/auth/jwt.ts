import { randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { refreshTokens, users, type User } from "@/lib/db/schema";

const JWT_ALGORITHM = "HS256";

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return new TextEncoder().encode(secret);
}

// Parses simple durations like "15m", "30d", "1h", "45s" into milliseconds.
function parseDurationMs(duration: string): number {
  const match = /^(\d+)\s*(s|m|h|d)$/.exec(duration.trim());
  if (!match) throw new Error(`Invalid duration: ${duration}`);
  const value = Number(match[1]);
  const unit = match[2];
  const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit]!;
  return value * unitMs;
}

export function accessTokenExpiry(): string {
  return process.env.JWT_ACCESS_EXPIRY ?? "1h";
}

// "Remember me" duration for the refresh-token cookie/row; the un-checked
// default is intentionally shorter than before now that the proxy silently
// refreshes an expired access token as long as this hasn't also expired —
// see apps/server/src/proxy.ts.
export function refreshTokenExpiry(rememberMe: boolean): string {
  if (rememberMe) return process.env.JWT_REMEMBER_EXPIRY ?? "90d";
  return process.env.JWT_REFRESH_EXPIRY ?? "7d";
}

export function durationToSeconds(duration: string): number {
  return Math.round(parseDurationMs(duration) / 1000);
}

/** Null for a user who doesn't exist. */
function sessionVersionOf(userId: string, conn: Pick<typeof db, "select"> = db): number | null {
  const row = conn.select({ version: users.sessionVersion }).from(users).where(eq(users.id, userId)).get();
  return row?.version ?? null;
}

export async function signAccessToken(userId: string, sessionVersion = sessionVersionOf(userId) ?? 0): Promise<string> {
  return new SignJWT({ userId, sessionVersion })
    .setProtectedHeader({ alg: JWT_ALGORITHM })
    .setIssuedAt()
    .setExpirationTime(accessTokenExpiry())
    .sign(getSecret());
}

/**
 * The user an access token was made for, or null if it is invalid, expired, or from before their sessions were ended.
 * Doesn't check that the user still exists.
 */
export async function verifyAccessToken(
  token: string,
): Promise<{ userId: string } | null> {
  const verified = await jwtVerify(token, getSecret(), { algorithms: [JWT_ALGORITHM] }).catch(() => null);
  if (typeof verified?.payload.userId !== "string") return null;
  const { userId, sessionVersion } = verified.payload as { userId: string; sessionVersion?: number };
  // Tokens from before the number was added count as 0, so updating the server signs nobody out.
  const current = sessionVersionOf(userId);
  if (current !== null && current !== (sessionVersion ?? 0)) return null;
  return { userId };
}

export function generateRefreshToken(): string {
  return randomBytes(32).toString("hex");
}

// `duration` defaults to the non-remembered expiry; pass `refreshTokenExpiry(true)`
// for a "Remember me" login. To sign someone in, use `createSession`.
export function storeRefreshToken(
  token: string,
  userId: string,
  duration = refreshTokenExpiry(false),
  conn: Pick<typeof db, "insert"> = db,
): void {
  const expiresAt = new Date(Date.now() + parseDurationMs(duration)).toISOString();
  conn.insert(refreshTokens).values({ token, userId, expiresAt }).run();
}

export type SignedInUser = Pick<User, "id" | "sessionVersion" | "passwordHash">;

/**
 * Makes the tokens for a new sign-in. Pass the user row the password was checked against: if the password has changed or
 * their sessions have been ended since it was read, this returns null and stores nothing. (Changing your own password
 * keeps your sessions, so the session number alone doesn't show it.)
 */
export async function createSession(
  user: SignedInUser,
  duration = refreshTokenExpiry(false),
): Promise<{ accessToken: string; refreshToken: string } | null> {
  const accessToken = await signAccessToken(user.id, user.sessionVersion);
  const refreshToken = generateRefreshToken();
  const stored = db.transaction((tx) => {
    const now = tx.select().from(users).where(eq(users.id, user.id)).get();
    if (now?.sessionVersion !== user.sessionVersion || now.passwordHash !== user.passwordHash) return false;
    storeRefreshToken(refreshToken, user.id, duration, tx);
    return true;
  });
  return stored ? { accessToken, refreshToken } : null;
}

async function storedUserId(token: string): Promise<string | null> {
  const row = await db.query.refreshTokens.findFirst({ where: eq(refreshTokens.token, token) });
  if (!row || new Date(row.expiresAt).getTime() < Date.now()) return null;
  return row.userId;
}

/**
 * The user a stored, unexpired refresh token belongs to, without using the token up. A token that was
 * rotated moments ago still counts, as long as its replacement does: the browser may have sent this request before
 * it received the new cookie.
 */
export async function userIdForRefreshToken(token: string): Promise<string | null> {
  const userId = await storedUserId(token);
  if (userId) return userId;
  const rotated = await recentRotations().get(token)?.catch(() => null);
  return rotated ? storedUserId(rotated.refreshToken) : null;
}

export async function invalidateRefreshToken(token: string): Promise<void> {
  await db.delete(refreshTokens).where(eq(refreshTokens.token, token));
}

/**
 * Signs out the session a refresh token belongs to. If the token was replaced moments ago, for example because the
 * answer was lost on the way to the phone, its replacement goes too.
 */
export async function endSession(token: string): Promise<void> {
  const rotated = await recentRotations().get(token)?.catch(() => null);
  if (rotated) await invalidateRefreshToken(rotated.refreshToken);
  await invalidateRefreshToken(token);
}

/** Ends every session of a user at once, including the access tokens that are already out. */
export async function endAllSessions(userId: string): Promise<void> {
  db.transaction((tx) => {
    tx.delete(refreshTokens).where(eq(refreshTokens.userId, userId)).run();
    tx.update(users).set({ sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, userId)).run();
  });
}

/**
 * SQLite's `datetime('now')` stores UTC as "YYYY-MM-DD HH:MM:SS" with no zone, which `new Date()` reads as local
 * time. Parse it as UTC; strings that already carry a zone (ISO with `Z` or an offset) pass through unchanged.
 */
function parseSqliteUtc(value: string): number {
  const bare = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value);
  return new Date(bare ? `${value.replace(" ", "T")}Z` : value).getTime();
}

export interface RotatedTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: string;
}

const ROTATION_GRACE_MS = 10_000;
/** For the mobile app, which may only try again once the connection is back. */
export const APP_ROTATION_GRACE_MS = 60_000;
// On globalThis because the proxy and each route bundle get their own copy of this module's state (see kids-pin.ts).
const rotationsKey = Symbol.for("home-cms.recentRotations");
function recentRotations(): Map<string, Promise<RotatedTokens | null>> {
  const g = globalThis as unknown as Record<symbol, Map<string, Promise<RotatedTokens | null>> | undefined>;
  return (g[rotationsKey] ??= new Map());
}

/**
 * rotateRefreshToken for clients that may ask twice. A refresh token works once, and in a browser requests travel in
 * parallel: when a screen wakes after its access token expired and sends a page load and a prefetch together, the
 * second would find the token used up and land on /login. The mobile app uses it too: if the answer is lost on the way, it asks again with
 * the old token. Requests within the grace period share one rotation instead, unless the new session has been
 * used up or ended since (logging out, a password reset).
 */
export async function rotateRefreshTokenOnce(
  oldToken: string,
  graceMs = ROTATION_GRACE_MS,
): Promise<RotatedTokens | null> {
  const recent = recentRotations();
  const shared = recent.get(oldToken);
  if (shared) {
    const rotated = await shared;
    return rotated && (await storedUserId(rotated.refreshToken)) ? rotated : null;
  }
  const rotation = rotateRefreshToken(oldToken);
  recent.set(oldToken, rotation);
  setTimeout(() => recent.delete(oldToken), graceMs).unref();
  try {
    const rotated = await rotation;
    if (!rotated) recent.delete(oldToken); // unknown tokens can be anything, so don't keep them
    return rotated;
  } catch (error) {
    recent.delete(oldToken); // a busy database: let the next request try again
    throw error;
  }
}

export async function rotateRefreshToken(oldToken: string): Promise<RotatedTokens | null> {
  const rows = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.token, oldToken))
    .limit(1);
  const existing = rows[0];
  if (!existing) return null;
  if (new Date(existing.expiresAt).getTime() < Date.now()) {
    await invalidateRefreshToken(oldToken);
    return null;
  }

  // Slide the same original session length forward on each rotation, so a
  // "Remember me" login stays remembered indefinitely across silent
  // refreshes instead of collapsing to the short default duration.
  const createdAtMs = existing.createdAt ? parseSqliteUtc(existing.createdAt) : Date.now();
  const originalDurationMs = Math.max(new Date(existing.expiresAt).getTime() - createdAtMs, 0);

  const newRefreshToken = generateRefreshToken();
  const refreshExpiresAt = new Date(Date.now() + originalDurationMs).toISOString();
  // In one step, so a session that is ended meanwhile can't come back with new tokens.
  const sessionVersion = db.transaction((tx) => {
    const removed = tx.delete(refreshTokens).where(eq(refreshTokens.token, oldToken)).run();
    if (removed.changes === 0) return null;
    tx.insert(refreshTokens)
      .values({ token: newRefreshToken, userId: existing.userId, expiresAt: refreshExpiresAt })
      .run();
    return sessionVersionOf(existing.userId, tx);
  });
  if (sessionVersion === null) return null;
  const accessToken = await signAccessToken(existing.userId, sessionVersion);
  return { accessToken, refreshToken: newRefreshToken, refreshExpiresAt };
}
