"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { nothingInProgress } from "@/lib/use-reliable-refresh";

/** How old the page may get before it is fetched again. */
export const STALE_AFTER_MS = 5 * 60_000;
/** Leave the page alone this long after the last touch, so nothing moves under someone's finger. */
export const QUIET_MS = 30_000;
/**
 * The same with a dialog open or a field focused. Typed text survives a refresh, but not one that lands on an error
 * page. Not forever, though: a dialog someone walked away from must not freeze the kitchen screen.
 */
export const QUIET_IN_PROGRESS_MS = 10 * 60_000;
/** A tap this soon after a refresh may have been saved after the refresh read the data, so refresh once more. */
export const OVERLAP_MS = 10_000;
export const CHECK_EVERY_MS = 15_000;

/**
 * Decides when an open page is fetched again, separate from React so it can be tested with fake timers. `check` does
 * nothing until the page is stale, visible and untouched for a while; then it refreshes, but only if the server
 * answers, because Next turns a refresh that can't reach the server into a full page load, and a wall screen would
 * be left on the browser's own error page while the server restarts.
 */
export function createFreshness({
  refresh,
  serverIsUp,
  isVisible,
  isBusy = () => false,
  now = Date.now,
}: {
  refresh: () => void;
  serverIsUp: () => Promise<boolean>;
  isVisible: () => boolean;
  /** A dialog is open or a field has focus. */
  isBusy?: () => boolean;
  now?: () => number;
}) {
  let freshAt = now();
  let touchedAt = -Infinity;
  let refreshedAt = -Infinity;
  let checking = false;
  return {
    touched() {
      touchedAt = now();
      if (touchedAt - refreshedAt < OVERLAP_MS) freshAt = -Infinity;
    },
    async check() {
      const idle = () => isVisible() && now() - touchedAt >= (isBusy() ? QUIET_IN_PROGRESS_MS : QUIET_MS);
      if (checking || !idle() || now() - freshAt < STALE_AFTER_MS) return;
      checking = true;
      try {
        // Checked again after the wait: someone may have touched the screen meanwhile.
        if ((await serverIsUp()) && idle()) {
          freshAt = refreshedAt = now();
          refresh();
        }
      } finally {
        checking = false;
      }
    },
  };
}

/** Whether the server answers, soon. */
export async function serverIsUp(): Promise<boolean> {
  try {
    return (await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(5_000) })).ok;
  } catch {
    return false;
  }
}

/**
 * Keeps a page that is left open up to date: a kitchen screen shows today's chores, not yesterday's. Refreshing
 * goes through proxy.ts, so it also keeps the session alive. Client state (open dialogs, typed text) survives a
 * router.refresh().
 */
export function KeepFresh() {
  const router = useRouter();
  useEffect(() => {
    const freshness = createFreshness({
      refresh: () => router.refresh(),
      serverIsUp,
      isVisible: () => document.visibilityState === "visible",
      isBusy: () => !nothingInProgress(),
    });
    const check = () => void freshness.check();
    const interval = setInterval(check, CHECK_EVERY_MS);
    // A tablet that slept has throttled timers; check as soon as it wakes.
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pointerdown", freshness.touched, { capture: true, passive: true });
    window.addEventListener("keydown", freshness.touched, { capture: true });
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pointerdown", freshness.touched, { capture: true });
      window.removeEventListener("keydown", freshness.touched, { capture: true });
    };
  }, [router]);
  return null;
}
