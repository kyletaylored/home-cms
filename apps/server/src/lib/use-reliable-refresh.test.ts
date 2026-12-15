import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRefreshRetrier } from "./use-reliable-refresh";

describe("createRefreshRetrier", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup(canReload = () => true) {
    const refresh = vi.fn();
    const reload = vi.fn();
    const retrier = createRefreshRetrier(refresh, reload, { delays: [1000, 2000], canReload });
    return { refresh, reload, retrier };
  }

  it("refreshes once and stops when the refresh lands", () => {
    const { refresh, reload, retrier } = setup();
    retrier.start();
    expect(refresh).toHaveBeenCalledTimes(1);
    retrier.cancel();
    vi.advanceTimersByTime(10_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it("retries a refresh that never lands, backing off, then reloads once", () => {
    const { refresh, reload, retrier } = setup();
    retrier.start();
    vi.advanceTimersByTime(999);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1999);
    expect(reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("restarts the attempts when a second save starts a new refresh", () => {
    const { refresh, reload, retrier } = setup();
    retrier.start();
    vi.advanceTimersByTime(1000); // second refresh
    retrier.start(); // a new save: third refresh, attempts start over
    vi.advanceTimersByTime(1000); // fourth refresh
    expect(refresh).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(1999);
    expect(reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does nothing after unmount, even when a save finishing later calls start()", () => {
    const { refresh, reload, retrier } = setup();
    retrier.setActive(false);
    retrier.start();
    vi.advanceTimersByTime(10_000);
    expect(refresh).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it("stops retrying when unmounted mid-retry", () => {
    const { refresh, reload, retrier } = setup();
    retrier.start();
    retrier.setActive(false);
    vi.advanceTimersByTime(10_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it("works again after StrictMode's simulated unmount and remount", () => {
    const { refresh, retrier } = setup();
    retrier.setActive(false);
    retrier.setActive(true);
    retrier.start();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("doesn't reload while the user is in the middle of something", () => {
    const { refresh, reload, retrier } = setup(() => false);
    retrier.start();
    vi.advanceTimersByTime(10_000);
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
  });
});
