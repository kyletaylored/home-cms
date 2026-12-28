import { describe, it, expect, vi } from "vitest";
import { withBalanceLock } from "./balance-lock";

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

/** A check-then-spend with a deliberate await between the read and the write, like the redeem route. */
function spender(state: { balance: number }, cost: number) {
  return async () => {
    const seen = state.balance;
    await tick();
    if (seen < cost) return false;
    state.balance = seen - cost;
    return true;
  };
}

describe("withBalanceLock", () => {
  it("without the lock, two concurrent spends both pass the check (the race it prevents)", async () => {
    const state = { balance: 10 };
    const results = await Promise.all([spender(state, 10)(), spender(state, 10)()]);
    expect(results).toEqual([true, true]);
  });

  it("with the lock, only one of two concurrent spends for the same member goes through", async () => {
    const state = { balance: 10 };
    const results = await Promise.all([
      withBalanceLock("kid", spender(state, 10)),
      withBalanceLock("kid", spender(state, 10)),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(state.balance).toBe(0);
  });

  it("doesn't serialize different members", async () => {
    const order: string[] = [];
    await Promise.all([
      withBalanceLock("a", async () => {
        order.push("a start");
        await tick();
        order.push("a end");
      }),
      withBalanceLock("b", async () => {
        order.push("b start");
        await tick();
        order.push("b end");
      }),
    ]);
    expect(order.slice(0, 2).sort()).toEqual(["a start", "b start"]);
  });

  it("keeps working after a locked call throws", async () => {
    await expect(withBalanceLock("kid", async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    await expect(withBalanceLock("kid", async () => "ok")).resolves.toBe("ok");
  });

  it("is shared by separate copies of the module, as in separate route bundles", async () => {
    vi.resetModules();
    const other = await import("./balance-lock");
    const order: string[] = [];
    let release = () => {};
    const first = withBalanceLock("shared", async () => {
      await new Promise<void>((resolve) => (release = resolve));
      order.push("first");
    });
    const second = other.withBalanceLock("shared", async () => void order.push("second"));
    await tick();
    release();
    await Promise.all([first, second]);
    expect(order).toEqual(["first", "second"]);
  });
});
