import { clientAddress } from "@/lib/auth/kids-pin";

// POST /api/devices/pair is public, because a new tablet has no login. The setup link holds a 256-bit token that nobody
// can guess, but the code a person types has six characters, so wrong codes are limited: per address, so one person's
// typing mistakes don't stop another tablet, and for the whole server, because an address can be forged. At 30 tries per
// 15 minutes, a code that lives for 10 minutes and has a billion possible values can't be found by guessing.
//
// The counters are in memory, like the Kids Mode PIN's: one container, short-lived, and gone after a restart.
export const PAIR_LIMITS = { windowMs: 15 * 60_000, perAddress: 10, total: 30 } as const;

const globalKey = Symbol.for("home-cms.pairLimiter");
/** Times of the wrong codes in the window, with who sent them. Never longer than PAIR_LIMITS.total. */
function failures(): { address: string; at: number }[] {
  const g = globalThis as unknown as Record<symbol, { address: string; at: number }[] | undefined>;
  const fresh = (g[globalKey] ?? []).filter((failure) => Date.now() - failure.at < PAIR_LIMITS.windowMs);
  g[globalKey] = fresh;
  return fresh;
}

/** Seconds until this address may try a code again, or 0 if it may try now. */
export function pairLockedFor(headers: Headers): number {
  const all = failures();
  const own = all.filter((failure) => failure.address === clientAddress(headers));
  const blocking = [
    ...(own.length >= PAIR_LIMITS.perAddress ? [own[0]!.at] : []),
    ...(all.length >= PAIR_LIMITS.total ? [all[0]!.at] : []),
  ];
  if (blocking.length === 0) return 0;
  return Math.max(1, Math.ceil((Math.max(...blocking) + PAIR_LIMITS.windowMs - Date.now()) / 1000));
}

export function recordWrongPairCode(headers: Headers) {
  failures().push({ address: clientAddress(headers), at: Date.now() });
}

/** For tests. */
export function resetPairLimiter() {
  (globalThis as unknown as Record<symbol, unknown>)[globalKey] = undefined;
}
