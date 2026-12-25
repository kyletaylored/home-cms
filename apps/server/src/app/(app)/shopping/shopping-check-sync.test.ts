import { describe, it, expect, vi } from "vitest";
import type { ShoppingList } from "@home-cms/shared";
import { ShoppingCheckSync, type SendShoppingCheckInput } from "./shopping-check-sync";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeList(overrides?: Partial<ShoppingList>): ShoppingList {
  return {
    weekStart: "2026-04-06",
    needToBuy: [
      {
        catalogId: "cat-milk",
        name: "Milk",
        quantity: "1 gal",
        category: "dairy",
        ambiguous: false,
        sourceRecipes: ["Cereal"],
        checked: false,
      },
      {
        catalogId: "cat-eggs",
        name: "Eggs",
        quantity: "12",
        category: "protein",
        ambiguous: false,
        sourceRecipes: ["Breakfast"],
        checked: false,
      },
    ],
    checkPantry: [],
    ...overrides,
  };
}

function flushMicrotasks() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("ShoppingCheckSync", () => {
  it("serializes and coalesces rapid toggles per catalogId so writes cannot race out of order", async () => {
    const calls: Array<{ input: SendShoppingCheckInput; res: ReturnType<typeof deferred<boolean>> }> = [];
    let latestChecked: Record<string, boolean> = {};
    const onError = vi.fn();

    const sync = new ShoppingCheckSync({
      list: makeList(),
      sendCheck: (input) => {
        const res = deferred<boolean>();
        calls.push({ input, res });
        return res.promise;
      },
      onStateChange: (next) => {
        latestChecked = next;
      },
      onError,
    });

    // Rapid double-tap: false -> true -> false while the first PUT is still in flight.
    sync.toggle("Milk", "cat-milk");
    expect(latestChecked.Milk).toBe(true);
    sync.toggle("Milk", "cat-milk");
    expect(latestChecked.Milk).toBeUndefined();

    // Only one PUT is in flight.
    expect(calls).toHaveLength(1);
    expect(calls[0]!.input).toEqual({
      weekStart: "2026-04-06",
      catalogId: "cat-milk",
      checked: true,
    });

    // First PUT resolves ok -> sync immediately dispatches the latest desired state (false).
    calls[0]!.res.resolve(true);
    await flushMicrotasks();

    expect(calls).toHaveLength(2);
    expect(calls[1]!.input).toEqual({
      weekStart: "2026-04-06",
      catalogId: "cat-milk",
      checked: false,
    });
    expect(latestChecked.Milk).toBeUndefined();

    calls[1]!.res.resolve(true);
    await flushMicrotasks();

    expect(sync.getConfirmed().Milk).toBeUndefined();
    expect(onError).not.toHaveBeenCalled();

    // Rapid triple-tap coalesces back to the in-flight value without sending an extra PUT.
    sync.toggle("Eggs", "cat-eggs"); // true (sent)
    sync.toggle("Eggs", "cat-eggs"); // false
    sync.toggle("Eggs", "cat-eggs"); // true (matches sending)
    expect(calls).toHaveLength(3);
    calls[2]!.res.resolve(true);
    await flushMicrotasks();

    expect(calls).toHaveLength(3);
    expect(latestChecked.Eggs).toBe(true);
    expect(sync.getConfirmed().Eggs).toBe(true);
  });

  it("rolls back to the last server-confirmed state instead of unconfirmed optimistic state", async () => {
    const calls: Array<{ input: SendShoppingCheckInput; res: ReturnType<typeof deferred<boolean>> }> = [];
    let latestChecked: Record<string, boolean> = {};
    const onError = vi.fn();

    // Start confirmed as checked: true.
    const list = makeList({
      needToBuy: [
        {
          catalogId: "cat-milk",
          name: "Milk",
          quantity: "1 gal",
          category: "dairy",
          ambiguous: false,
          sourceRecipes: [],
          checked: true,
        },
      ],
    });

    const sync = new ShoppingCheckSync({
      list,
      sendCheck: (input) => {
        const res = deferred<boolean>();
        calls.push({ input, res });
        return res.promise;
      },
      onStateChange: (next) => {
        latestChecked = next;
      },
      onError,
    });

    // Double-tap while offline: true -> false (sent) -> true (desired matches confirmed) -> false (desired != confirmed).
    sync.toggle("Milk", "cat-milk");
    sync.toggle("Milk", "cat-milk");
    sync.toggle("Milk", "cat-milk");
    expect(latestChecked.Milk).toBeUndefined();

    // Server request fails: must roll back to confirmed state (true), not unconfirmed optimistic state.
    calls[0]!.res.resolve(false);
    await flushMicrotasks();

    expect(latestChecked.Milk).toBe(true);
    expect(sync.getConfirmed().Milk).toBe(true);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("rolls back to confirmed false when a failed toggle follows a successful check", async () => {
    const calls: Array<{ input: SendShoppingCheckInput; res: ReturnType<typeof deferred<boolean>> }> = [];
    let latestChecked: Record<string, boolean> = {};
    const onError = vi.fn();

    const sync = new ShoppingCheckSync({
      list: makeList(),
      sendCheck: (input) => {
        const res = deferred<boolean>();
        calls.push({ input, res });
        return res.promise;
      },
      onStateChange: (next) => {
        latestChecked = next;
      },
      onError,
    });

    // First toggle succeeds -> confirmed becomes true.
    sync.toggle("Milk", "cat-milk");
    calls[0]!.res.resolve(true);
    await flushMicrotasks();
    expect(sync.getConfirmed().Milk).toBe(true);

    // Second toggle (to false) fails with network rejection -> rolls back to confirmed true.
    sync.toggle("Milk", "cat-milk");
    expect(latestChecked.Milk).toBeUndefined();
    calls[1]!.res.reject(new TypeError("offline"));
    await flushMicrotasks();

    expect(latestChecked.Milk).toBe(true);
    expect(sync.getConfirmed().Milk).toBe(true);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("toggles local state cleanly when catalogId is missing", () => {
    const sendCheck = vi.fn();
    let latestChecked: Record<string, boolean> = {};
    const onError = vi.fn();

    const sync = new ShoppingCheckSync({
      list: makeList({
        needToBuy: [
          {
            name: "Mystery Item",
            quantity: "1",
            category: "other",
            ambiguous: false,
            sourceRecipes: [],
          },
        ],
      }),
      sendCheck,
      onStateChange: (next) => {
        latestChecked = next;
      },
      onError,
    });

    sync.toggle("Mystery Item", undefined);
    expect(latestChecked["Mystery Item"]).toBe(true);

    sync.toggle("Mystery Item", undefined);
    expect(latestChecked["Mystery Item"]).toBeUndefined();

    expect(sendCheck).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it("preserves in-flight toggles during a same-week server refresh while updating settled items", async () => {
    const calls: Array<{ input: SendShoppingCheckInput; res: ReturnType<typeof deferred<boolean>> }> = [];
    let latestChecked: Record<string, boolean> = {};

    const sync = new ShoppingCheckSync({
      list: makeList(),
      sendCheck: (input) => {
        const res = deferred<boolean>();
        calls.push({ input, res });
        return res.promise;
      },
      onStateChange: (next) => {
        latestChecked = next;
      },
      onError: vi.fn(),
    });

    // Milk has an active in-flight toggle to true.
    sync.toggle("Milk", "cat-milk");
    expect(latestChecked.Milk).toBe(true);

    // Server refresh arrives with Milk still false, Eggs now true (from another device).
    sync.syncFromServer(
      makeList({
        needToBuy: [
          {
            catalogId: "cat-milk",
            name: "Milk",
            quantity: "1 gal",
            category: "dairy",
            ambiguous: false,
            sourceRecipes: ["Cereal"],
            checked: false,
          },
          {
            catalogId: "cat-eggs",
            name: "Eggs",
            quantity: "12",
            category: "protein",
            ambiguous: false,
            sourceRecipes: ["Breakfast"],
            checked: true,
          },
        ],
      }),
    );

    // In-flight Milk stays true (and confirmed stays false until server confirms).
    expect(latestChecked.Milk).toBe(true);
    expect(sync.getConfirmed().Milk).toBeUndefined();
    // Settled Eggs updates from the server payload.
    expect(latestChecked.Eggs).toBe(true);
    expect(sync.getConfirmed().Eggs).toBe(true);

    // Resolving Milk confirms it cleanly.
    calls[0]!.res.resolve(true);
    await flushMicrotasks();
    expect(sync.getConfirmed().Milk).toBe(true);
  });

  it("handles double-tap offline when desired returns to confirmed state without extra PUT or error toast", async () => {
    const calls: Array<{ input: SendShoppingCheckInput; res: ReturnType<typeof deferred<boolean>> }> = [];
    let latestChecked: Record<string, boolean> = {};
    const onError = vi.fn();

    const sync = new ShoppingCheckSync({
      list: makeList(),
      sendCheck: (input) => {
        const res = deferred<boolean>();
        calls.push({ input, res });
        return res.promise;
      },
      onStateChange: (next) => {
        latestChecked = next;
      },
      onError,
    });

    // false -> true (sent) -> false (matches confirmed false).
    sync.toggle("Milk", "cat-milk");
    sync.toggle("Milk", "cat-milk");
    calls[0]!.res.resolve(false);
    await flushMicrotasks();

    expect(calls).toHaveLength(1);
    expect(latestChecked.Milk).toBeUndefined();
    expect(sync.getConfirmed().Milk).toBeUndefined();
    expect(onError).not.toHaveBeenCalled();
  });
});
