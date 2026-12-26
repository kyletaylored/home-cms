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

function conflictSummaryTitle(count: number): string {
  return count === 1 ? "1 sync conflict resolved" : `${count} sync conflicts resolved`;
}

export function CalendarSyncBanner({
  initialStatus,
  canRetry,
}: {
  initialStatus: CalendarSyncStatus | null;
  canRetry: boolean;
}) {
  const [status, setStatus] = useState<CalendarSyncStatus | null>(initialStatus);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [conflictsDismissed, setConflictsDismissed] = useState(false);

  // Sync with fresh status on mount (and allow client-side route stubs in E2E).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/calendar/sync-status")
      .then(async (res) => {
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        return (json?.data ?? null) as CalendarSyncStatus | null;
      })
      .then((fresh) => {
        if (!cancelled && fresh) {
          setStatus(fresh);
        }
      })
      .catch(() => {
        // Keep the server-rendered status if the background refresh fails.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshStatus() {
    const res = await fetch("/api/calendar/sync-status");
    if (!res.ok) return;
    const json = await res.json().catch(() => null);
    if (json?.data) {
      setStatus(json.data as CalendarSyncStatus);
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
        return;
      }
      await refreshStatus();
      setConflictsDismissed(false);
    } catch {
      setRetryError("Couldn't reach the server to retry sync");
    } finally {
      setRetrying(false);
    }
  }

  if (!status || !status.enabled) return null;

  const showError = status.status === "error" && status.error !== null;
  const showConflicts = !showError && !conflictsDismissed && status.conflictCount > 0;

  if (!showError && !showConflicts && !retryError) return null;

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
        {status.error.needsReconnect && (
          <Button type="button" variant="outline" size="sm" asChild>
            <Link href="/profile">Reconnect Google</Link>
          </Button>
        )}
      </div>
    );

    return (
      <Alert variant="error" title="Google Calendar sync failed" action={actions}>
        <p>{status.error.message}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
          {lastAttemptLabel && <span>Last attempt: {lastAttemptLabel}</span>}
          {status.conflictCount > 0 && (
            <span>
              {status.conflictCount === 1
                ? "1 conflict also recorded"
                : `${status.conflictCount} conflicts also recorded`}
            </span>
          )}
        </div>
        {retryError && <p className="pt-1 text-xs text-destructive">{retryError}</p>}
      </Alert>
    );
  }

  const visibleConflicts = expanded ? status.conflicts : status.conflicts.slice(0, 2);
  const hasMoreConflicts = status.conflicts.length > 2;
  const conflictActions = (
    <div className="flex flex-wrap items-center gap-2">
      {hasMoreConflicts && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
          {expanded ? "Show fewer" : `Show all ${status.conflicts.length}`}
        </Button>
      )}
      {canRetry && (
        <Button type="button" variant="outline" size="sm" loading={retrying} onClick={handleRetrySync}>
          <RefreshCw aria-hidden />
          Retry sync
        </Button>
      )}
    </div>
  );

  return (
    <Alert
      variant="warning"
      title={conflictSummaryTitle(status.conflictCount)}
      dismissible
      onDismiss={() => setConflictsDismissed(true)}
      action={conflictActions}
    >
      <p>Both Home CMS and Google Calendar edited these events between syncs.</p>
      {visibleConflicts.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-foreground">
          {visibleConflicts.map((conflict) => {
            const resolvedLabel = formatHumanDateTime(conflict.resolvedAt);
            return (
              <li key={conflict.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-medium">{conflict.eventTitle}</span>
                <span className="text-muted-foreground">
                  {conflict.keptSide === "local" ? "Kept local edit" : "Kept Google edit"}
                  {resolvedLabel ? ` · ${resolvedLabel}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {retryError && (
        <p role="alert" className="pt-1 text-xs text-destructive">
          {retryError}
        </p>
      )}
    </Alert>
  );
}
