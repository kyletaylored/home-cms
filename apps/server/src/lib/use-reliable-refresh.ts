"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Wait after each router.refresh() before trying again; one refresh per entry, then a reload. Generous and
 * backing off: this is for a slow, loaded server, where each retry costs another full server render.
 */
export const REFRESH_DELAYS_MS = [5_000, 8_000];

export interface RefreshRetrier {
  /** Start refreshing; restarts the attempts if one is already pending. A no-op while inactive. */
  start(): void;
  /** The refresh landed: stop retrying. */
  cancel(): void;
  /** Inactive (unmounted) retriers never refresh or reload, even if a save finishes later and calls start(). */
  setActive(active: boolean): void;
}

/**
 * The retry loop behind useReliableRefresh, separate from React so it can be tested with fake timers: refresh,
 * and if `cancel()` hasn't been called within the next delay, refresh again; after the last delay, reload,
 * unless `canReload()` says that would throw away something the user is doing.
 */
export function createRefreshRetrier(
  refresh: () => void,
  reload: () => void,
  { delays = REFRESH_DELAYS_MS, canReload = () => true }: { delays?: number[]; canReload?: () => boolean } = {},
): RefreshRetrier {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let tries = 0;
  let active = true;
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const attempt = () => {
    timer = null;
    if (!active) return;
    if (tries >= delays.length) {
      if (canReload()) reload();
      return;
    }
    refresh();
    timer = setTimeout(attempt, delays[tries++]);
  };
  return {
    start() {
      if (!active) return;
      cancel();
      tries = 0;
      attempt();
    },
    cancel,
    setActive(value) {
      active = value;
      if (!value) cancel();
    },
  };
}

/** A reload would lose an open dialog or what the user is typing; in that case just stop retrying. */
export function nothingInProgress(): boolean {
  if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return false;
  const focused = document.activeElement;
  return !(focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement || focused instanceof HTMLSelectElement);
}

/**
 * `router.refresh()` that makes sure the screen shows the server's new state.
 *
 * Under load, a refresh sometimes fetched the new RSC payload but never re-rendered (QA finding 20), leaving a
 * stale screen after a successful save. Every refresh that does land deserializes new prop objects, so pass the
 * server-rendered data this component shows as `serverData`: when its identity changes the refresh has landed.
 * If it hasn't, refresh again (REFRESH_DELAYS_MS), then reload the page if nothing is in progress.
 */
export function useReliableRefresh(serverData: unknown): () => void {
  const router = useRouter();
  const [retrier] = useState(() =>
    createRefreshRetrier(
      () => router.refresh(),
      () => window.location.reload(),
      { canReload: nothingInProgress },
    ),
  );

  // Mounted: allowed to refresh. Unmounted: never, even if a save in flight finishes later and calls start().
  // StrictMode's simulated unmount/remount runs both halves, so the retrier ends up active again.
  useEffect(() => {
    retrier.setActive(true);
    return () => retrier.setActive(false);
  }, [retrier]);

  // New server data: whatever refresh was pending has landed.
  useEffect(() => retrier.cancel(), [serverData, retrier]);

  return retrier.start;
}
