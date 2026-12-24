import { describe, expect, it, vi } from "vitest";
import { createFreshness, QUIET_IN_PROGRESS_MS, QUIET_MS, STALE_AFTER_MS } from "./keep-fresh";

function setup() {
  const state = { now: 1_000, visible: true, up: true, busy: false };
  const refresh = vi.fn();
  const serverIsUp = vi.fn(async () => state.up);
  const freshness = createFreshness({ refresh, serverIsUp, isVisible: () => state.visible, isBusy: () => state.busy, now: () => state.now });
  return { state, refresh, serverIsUp, freshness };
}

describe("createFreshness", () => {
  it("refreshes once the page is stale, then waits again", async () => {
    const { state, refresh, freshness } = setup();
    state.now += STALE_AFTER_MS - 1;
    await freshness.check();
    expect(refresh).not.toHaveBeenCalled();
    state.now += 1;
    await freshness.check();
    await freshness.check();
    expect(refresh).toHaveBeenCalledTimes(1);
    state.now += STALE_AFTER_MS;
    await freshness.check();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("waits until nobody has touched the screen for a while", async () => {
    const { state, refresh, freshness } = setup();
    state.now += STALE_AFTER_MS;
    freshness.touched();
    await freshness.check();
    expect(refresh).not.toHaveBeenCalled();
    state.now += QUIET_MS;
    await freshness.check();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh if the screen is touched while the server is being asked", async () => {
    const { state, refresh, serverIsUp, freshness } = setup();
    state.now += STALE_AFTER_MS;
    serverIsUp.mockImplementationOnce(async () => {
      freshness.touched();
      return true;
    });
    await freshness.check();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("leaves an open dialog alone for longer, but not forever", async () => {
    const { state, refresh, freshness } = setup();
    state.busy = true;
    state.now += STALE_AFTER_MS;
    freshness.touched();
    state.now += QUIET_MS;
    await freshness.check();
    expect(refresh).not.toHaveBeenCalled();
    state.now += QUIET_IN_PROGRESS_MS;
    await freshness.check();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("refreshes once more after a tap that overlapped a refresh", async () => {
    const { state, refresh, freshness } = setup();
    state.now += STALE_AFTER_MS;
    await freshness.check();
    state.now += 1_000;
    freshness.touched();
    state.now += QUIET_MS;
    await freshness.check();
    await freshness.check();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("does nothing while hidden, and retries when the server was down", async () => {
    const { state, refresh, serverIsUp, freshness } = setup();
    state.now += STALE_AFTER_MS;
    state.visible = false;
    await freshness.check();
    expect(serverIsUp).not.toHaveBeenCalled();
    state.visible = true;
    state.up = false;
    await freshness.check();
    expect(refresh).not.toHaveBeenCalled();
    state.up = true;
    await freshness.check();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
