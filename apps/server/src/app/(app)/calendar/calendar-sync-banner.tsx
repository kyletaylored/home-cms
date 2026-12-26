"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import type { CalendarSyncStatus } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

function formatHumanDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

const REFRESH_MS = 5 * 60 * 1000;
const RUNNING_REFRESH_MS = 15 * 1000;
const DISMISSED_KEY = "home-cms:calendar-conflicts-dismissed";

/** Null when storage is blocked; the notice then comes back on the next visit. */
function readDismissed(): string | null {
  try {
    return window.localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

function conflictSummaryTitle(count: number): string {
  return count === 1 ? "1 sync conflict resolved" : `${count} sync conflicts resolved`;
}

export function CalendarSyncBanner({
  initialStatus = null,
  canRetry,
  canReconnect,
}: {
  /** Only for tests: times use the browser's time zone, so the server never renders this. */
  initialStatus?: CalendarSyncStatus | null;
  canRetry: boolean;
  /** True for the person whose Google account runs the sync. Reconnecting any other account wouldn't help. */
  canReconnect: boolean;
}) {
  const [status, setStatus] = useState<CalendarSyncStatus | null>(initialStatus);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  // The newest conflict this browser has dismissed, so only later ones bring the notice back.
  const [dismissedThrough, setDismissedThrough] = useState("");

  /** Returns whether a sync is running now. */
  async function refreshStatus(): Promise<boolean> {
    try {
      const res = await fetch("/api/calendar/sync-status");
      if (!res.ok) return false;
      const json = await res.json();
      if (!json?.data) return false;
      const fresh = json.data as CalendarSyncStatus;
      // The server forgets the last error while a sync runs, so keep showing what we know until it ends.
      setDismissedThrough((known) => readDismissed() ?? known);
      setStatus((known) => (fresh.running && known ? known : fresh));
      return fresh.running;
    } catch {
      // Keep showing the last known status.
      return false;
    }
  }

  // The calendar can stay open all day on a kitchen screen, so keep checking.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function poll() {
      const running = await refreshStatus();
      if (!stopped) timer = setTimeout(() => void poll(), running ? RUNNING_REFRESH_MS : REFRESH_MS);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  function dismissConflicts() {
    const newest = status?.conflicts[0]?.resolvedAt ?? "";
    setDismissedThrough(newest);
    try {
      window.localStorage.setItem(DISMISSED_KEY, newest);
    } catch {
      // Storage is blocked, see readDismissed.
    }
  }

  async function handleRetrySync() {
    setRetrying(true);
    setRetryError(null);
    try {
      const res = await fetch("/api/jobs/calendar-sync/run", { method: "POST" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setRetryError(
          res.status === 409
            ? "A sync is already running"
            : json?.error?.message || "Couldn't retry Google Calendar sync",
        );
        void refreshStatus();
        return;
      }
      await refreshStatus();
    } catch {
      setRetryError("Couldn't reach the server to retry sync");
    } finally {
      setRetrying(false);
    }
  }

  if (!status || !status.enabled) return null;

  const showError = status.status === "error" && status.error !== null;
  const newConflicts = status.conflicts.filter((conflict) => conflict.resolvedAt > dismissedThrough);
  // The list is capped. The server's total is right only if nothing was dismissed before.
  const newCount = dismissedThrough === "" ? status.conflictCount : newConflicts.length;
  const showConflicts = !showError && newConflicts.length > 0;

  if (!showError && !showConflicts) return null;

  if (showError && status.error) {
    const lastAttemptLabel = formatHumanDateTime(status.lastAttemptAt);
    const actions = (
      <div className="flex flex-wrap items-center gap-2">
        {canRetry && (
          <Button type="button" variant="outline" size="sm" loading={retrying} onClick={handleRetrySync}>
            <RefreshCw aria-hidden />
            Retry sync
          </Button>
        )}
        {status.error.needsReconnect && canReconnect && (
          <Button type="button" variant="outline" size="sm" asChild>
            <Link href="/profile">Reconnect Google</Link>
          </Button>
        )}
      </div>
    );

    return (
      <Alert variant="error" title="Google Calendar sync failed" action={actions}>
        <p>{status.error.message}</p>
        {status.error.needsReconnect && !canReconnect && (
          <p>Ask the person who connected Google Calendar to do this from their profile</p>
        )}
        {!canRetry && <p>Home CMS tries again every few minutes</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
          {lastAttemptLabel && <span>Last attempt: {lastAttemptLabel}</span>}
          {newCount > 0 && (
            <span>
              {newCount === 1
                ? "1 conflict also recorded"
                : `${newCount} conflicts also recorded`}
            </span>
          )}
        </div>
        {retryError && <p className="pt-1 text-xs text-destructive">{retryError}</p>}
      </Alert>
    );
  }

  const visibleConflicts = expanded ? newConflicts : newConflicts.slice(0, 2);
  const hasMoreConflicts = newConflicts.length > 2;
  const conflictActions = hasMoreConflicts ? (
    <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded((prev) => !prev)}>
      {expanded ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
      {expanded ? "Show fewer" : `Show all ${newConflicts.length}`}
    </Button>
  ) : undefined;

  return (
    <Alert
      variant="info"
      title={conflictSummaryTitle(newCount)}
      dismissible
      onDismiss={dismissConflicts}
      action={conflictActions}
    >
      <p>These events changed in both Home CMS and Google Calendar. One version was kept.</p>
      {visibleConflicts.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-foreground">
          {visibleConflicts.map((conflict) => {
            const resolvedLabel = formatHumanDateTime(conflict.resolvedAt);
            return (
              <li key={conflict.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-medium">{conflict.eventTitle}</span>
                <span className="text-muted-foreground">
                  {conflict.keptSide === "local" ? "Kept the Home CMS version" : "Kept the Google version"}
                  {resolvedLabel ? ` · ${resolvedLabel}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Alert>
  );
}
