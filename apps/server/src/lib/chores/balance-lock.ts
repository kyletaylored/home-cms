// Serializes balance-checked writes for one family member, so two requests can't both read the same balance and
// both spend it. The server is a single Node process over one SQLite file, so an in-process lock is enough; a
// multi-process deployment would need the check and the insert in one SQL statement instead.
const tails = new Map<string, Promise<unknown>>();

export async function withBalanceLock<T>(memberId: string, fn: () => Promise<T>): Promise<T> {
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
