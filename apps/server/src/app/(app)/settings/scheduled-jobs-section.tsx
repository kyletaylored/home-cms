"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CircleAlert, Loader2, MinusCircle, Play } from "lucide-react";
import type { ScheduledJob } from "@home-cms/shared";
import { sanitizeCalendarSyncError } from "@/lib/calendar/syncError";
import { SettingsSection } from "@/components/settings-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

function formatTimestamp(iso: string | null, timeZone: string, hour12: boolean): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12,
    }).format(date);
  }
}

function formatDuration(durationMs: number | null): string | null {
  if (durationMs === null) return null;
  if (durationMs < 1000) return `${durationMs} ms`;
  const seconds = durationMs / 1000;
  return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)} s`;
}

function StatusBadge({ job, busy }: { job: ScheduledJob; busy: boolean }) {
  if (busy || job.running || job.lastStatus === "running") {
    return (
      <Badge variant="outline">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
        Running
      </Badge>
    );
  }
  if (job.lastStatus === "success") {
    return (
      <Badge variant="default">
        <Check className="h-3 w-3" aria-hidden />
        Succeeded
      </Badge>
    );
  }
  if (job.lastStatus === "skipped") {
    return (
      <Badge variant="secondary">
        <MinusCircle className="h-3 w-3" aria-hidden />
        Skipped
      </Badge>
    );
  }
  if (job.lastStatus === "failed") {
    return (
      <Badge variant="destructive">
        <CircleAlert className="h-3 w-3" aria-hidden />
        Failed
      </Badge>
    );
  }
  return <Badge variant="outline">Not run yet</Badge>;
}

export function ScheduledJobsSection({
  initialJobs,
  hour12 = true,
  ownsCalendarSync = true,
}: {
  initialJobs: ScheduledJob[];
  hour12?: boolean;
  /** Sync runs on one person's Google account, and only they can reconnect it. */
  ownsCalendarSync?: boolean;
}) {
  const { toast } = useToast();
  const [jobs, setJobs] = useState<ScheduledJob[]>(initialJobs);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({});

  async function refreshJobs() {
    try {
      const res = await fetch("/api/jobs");
      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.data)) {
        setJobs(json.data);
      }
    } catch {
      // Best-effort refresh — keep the more specific action error visible.
    }
  }

  async function handleRunNow(job: ScheduledJob) {
    setRunningId(job.id);
    setActionErrors((prev) => {
      const next = { ...prev };
      delete next[job.id];
      return next;
    });

    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(job.id)}/run`, {
        method: "POST",
      });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        const message =
          res.status === 409
            ? "This job is already running"
            : json?.error?.message || "Couldn't run this job";
        setActionErrors((prev) => ({ ...prev, [job.id]: message }));
        toast({ title: `Couldn't run ${job.name}`, description: message, variant: "destructive" });
        await refreshJobs();
        return;
      }

      const updated: ScheduledJob | undefined = json?.data;
      if (updated) {
        setJobs((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        if (updated.lastStatus === "failed") {
          toast({
            title: `${updated.name} failed`,
            description: updated.lastError ?? "Check the error details below",
            variant: "destructive",
          });
        } else if (updated.lastStatus === "skipped") {
          toast({
            title: `Skipped ${updated.name}`,
            description: updated.lastSummary ?? undefined,
          });
        } else {
          toast({ title: `Finished ${updated.name}` });
        }
      } else {
        await refreshJobs();
      }
    } catch {
      const message = "Couldn't reach the server";
      setActionErrors((prev) => ({ ...prev, [job.id]: message }));
      toast({ title: `Couldn't run ${job.name}`, description: message, variant: "destructive" });
    } finally {
      setRunningId(null);
    }
  }

  return (
    <SettingsSection
      id="scheduled-jobs"
      title="Scheduled jobs"
      description="Background tasks run in your household time zone. Missed runs catch up once when the server restarts"
    >
      <div className="space-y-3">
        {jobs.map((job) => {
          const busy = runningId === job.id;
          const duration = formatDuration(job.lastDurationMs);
          const actionError = actionErrors[job.id];
          const scheduleText =
            job.schedule.kind === "interval"
              ? job.scheduleLabel
              : `${job.scheduleLabel} (${job.timeZone})`;

          return (
            <div
              key={job.id}
              className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{job.name}</p>
                  <StatusBadge job={job} busy={busy} />
                </div>
                <p className="text-sm text-muted-foreground">{job.description}</p>
                <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                  <div className="flex gap-1">
                    <dt>Schedule:</dt>
                    <dd className="text-foreground">{scheduleText}</dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>Last run:</dt>
                    <dd className="text-foreground">
                      {formatTimestamp(job.lastStartedAt, job.timeZone, hour12)}
                      {duration && !job.running ? ` (${duration})` : ""}
                    </dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>Next run:</dt>
                    <dd className="text-foreground">
                      {formatTimestamp(job.nextRunAt, job.timeZone, hour12)}
                    </dd>
                  </div>
                </dl>
                {(job.lastStatus === "success" || job.lastStatus === "skipped") &&
                  job.lastSummary && (
                    <p className="text-xs text-muted-foreground">{job.lastSummary}</p>
                  )}
                {job.lastStatus === "failed" && job.lastError && (
                  <div className="space-y-1">
                    <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
                      <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span>{job.lastError}</span>
                    </p>
                    {job.id === "calendar-sync" && (
                      <div className="flex flex-wrap items-center gap-3 pl-5 text-xs">
                        {sanitizeCalendarSyncError(job.lastError).needsReconnect && (ownsCalendarSync ? (
                          <Link href="/profile" className="text-primary-text underline-offset-4 hover:underline">
                            Reconnect Google
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">Ask the person who connected Google Calendar to reconnect it</span>
                        ))}
                        <Link href="/calendar" className="text-muted-foreground underline-offset-4 hover:underline">
                          View calendar
                        </Link>
                      </div>
                    )}
                  </div>
                )}
                {actionError && (
                  <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
                    <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span>{actionError}</span>
                  </p>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full shrink-0 sm:w-auto"
                loading={busy}
                disabled={job.running || (runningId !== null && !busy)}
                onClick={() => handleRunNow(job)}
              >
                <Play aria-hidden />
                Run now
              </Button>
            </div>
          );
        })}
      </div>
    </SettingsSection>
  );
}
