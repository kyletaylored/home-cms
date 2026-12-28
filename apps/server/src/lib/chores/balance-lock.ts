// Serializes balance-checked writes for one family member, so two requests can't both read the same balance and
// both spend it. The server is a single Node process over one SQLite file, so an in-process lock is enough; a
// multi-process deployment would need the check and the insert in one SQL statement instead.
// On globalThis because each route bundle gets its own copy of this module's state (see kids-pin.ts), and chores,
// rewards and the assistant endpoint all have to wait for each other.
const key = Symbol.for("home-cms.balance-lock");
function lockTails(): Map<string, Promise<unknown>> {
  const g = globalThis as unknown as Record<symbol, Map<string, Promise<unknown>> | undefined>;
  return (g[key] ??= new Map());
}

export async function withBalanceLock<T>(memberId: string, fn: () => Promise<T>): Promise<T> {
  const tails = lockTails();
  const previous = tails.get(memberId) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  const tail = run.catch(() => undefined);
  tails.set(memberId, tail);
  try {
    return await run;
  } finally {
    if (tails.get(memberId) === tail) tails.delete(memberId);
  }
}
