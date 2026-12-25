"use client";

import { useState } from "react";
import { Check, CircleAlert, ExternalLink, RefreshCw } from "lucide-react";
import type { UpdateCheckRunResponse, UpdateStatus } from "@home-cms/shared";
import { SettingsSection } from "@/components/settings-section";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";

const ALLOWED_RELEASES_PATH = "/kyletaylored/home-cms/releases";

function safeReleaseUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    if (parsed.hostname.toLowerCase() !== "github.com") return null;
    if (parsed.port !== "") return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.pathname !== ALLOWED_RELEASES_PATH && !parsed.pathname.startsWith(`${ALLOWED_RELEASES_PATH}/`)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function formatDate(iso: string | null, timeZone: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  }
}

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

export function UpdatesSection({
  initialStatus,
  timeZone = "UTC",
  hour12 = true,
}: {
  initialStatus: UpdateStatus;
  timeZone?: string;
  hour12?: boolean;
}) {
  const { toast } = useToast();
  const [status, setStatus] = useState<UpdateStatus>(initialStatus);
  const [enabled, setEnabled] = useState<boolean>(initialStatus.enabled);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const releaseUrl = safeReleaseUrl(status.releaseNotesUrl);
  const publishedDate = formatDate(status.publishedAt, timeZone);
  const imageTag = (status.updateAvailable && status.latestVersion ? status.latestVersion : status.currentVersion).replace(/^[vV]/, "");
  const channelLabel = status.channel === "prerelease" ? "Beta" : "Stable";

  async function handleToggleEnabled(next: boolean) {
    const previous = enabled;
    setEnabled(next);
    setSaving(true);
    setToggleError(null);

    try {
      const res = await fetch("/api/updates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) {
        setEnabled(previous);
        const message = json?.error?.message || "Couldn't save update-check preference";
        setToggleError(message);
        toast({ title: "Couldn't save setting", description: message, variant: "destructive" });
        return;
      }
      const updated = json.data as UpdateStatus;
      setStatus(updated);
      setEnabled(updated.enabled);
      toast({ title: updated.enabled ? "Automatic update checks turned on" : "Automatic update checks turned off" });
    } catch {
      setEnabled(previous);
      const message = "Couldn't reach the server";
      setToggleError(message);
      toast({ title: "Couldn't save setting", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckNow() {
    setChecking(true);
    try {
      const res = await fetch("/api/updates/check", { method: "POST" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          res.status === 409
            ? "An update check is already running"
            : json?.error?.message || "Couldn't check for updates";
        toast({ title: "Update check didn't run", description: message, variant: "destructive" });
        return;
      }
      const payload = json?.data as UpdateCheckRunResponse | undefined;
      if (payload?.status) {
        setStatus(payload.status);
        setEnabled(payload.status.enabled);
        if (payload.status.updateAvailable && payload.status.latestVersion) {
          toast({ title: `Version ${payload.status.latestVersion} is available` });
        } else if (payload.status.lastOutcome === "unavailable") {
          toast({ title: "Couldn't reach GitHub right now" });
        } else {
          toast({ title: "You're on the latest version" });
        }
      }
    } catch {
      toast({ title: "Couldn't reach the server", variant: "destructive" });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div id="updates" className="scroll-mt-20">
      <SettingsSection
        title="Updates"
        description="Home CMS checks GitHub Releases once a day with no household data sent. It only notifies admins and never updates by itself"
      >
        {status.updateAvailable && status.latestVersion && (
          <Alert
            variant="info"
            title={`Version ${status.latestVersion} is available`}
            action={
              releaseUrl ? (
                <a
                  href={releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-(--touch-target) items-center gap-1.5 rounded-sm text-sm font-medium text-primary-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  View release notes
                  <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              ) : undefined
            }
          >
            <p className="tabular-nums">
              You&apos;re running {status.currentVersion}
              {publishedDate ? ` · Released ${publishedDate}` : ""}
            </p>
          </Alert>
        )}

        <div className="space-y-4 rounded-md border p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-foreground tabular-nums">
                  Current version {status.currentVersion}
                </p>
                <Badge variant="outline">{channelLabel}</Badge>
                {!status.updateAvailable && status.lastOutcome === "up_to_date" && (
                  <Badge variant="default">
                    <Check className="h-3 w-3" aria-hidden />
                    Up to date
                  </Badge>
                )}
              </div>
              <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                {status.latestVersion && (
                  <div className="flex gap-1">
                    <dt>Latest seen:</dt>
                    <dd className="text-foreground">{status.latestVersion}</dd>
                  </div>
                )}
                <div className="flex gap-1">
                  <dt>Last checked:</dt>
                  <dd className="text-foreground">
                    {formatTimestamp(status.lastCheckedAt, timeZone, hour12)}
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt>Next check:</dt>
                  <dd className="text-foreground">
                    {enabled ? formatTimestamp(status.nextCheckAt, timeZone, hour12) : "Off"}
                  </dd>
                </div>
              </dl>
              {status.lastOutcome === "unavailable" && status.lastNote && (
                <p className="text-xs text-muted-foreground">{status.lastNote}</p>
              )}
              {status.lastOutcome === "up_to_date" &&
                status.lastNote === "No stable release published yet" && (
                  <p className="text-xs text-muted-foreground">{status.lastNote}</p>
                )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full shrink-0 sm:w-auto"
              loading={checking}
              disabled={saving}
              onClick={handleCheckNow}
            >
              <RefreshCw aria-hidden />
              Check now
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t pt-4">
          <div className="space-y-0.5">
            <Label htmlFor="update-check-enabled-switch">Check for updates daily</Label>
            <p className="text-xs text-muted-foreground">
              {status.channel === "prerelease"
                ? "Checks for newer beta and stable releases on GitHub"
                : "Checks for newer stable releases on GitHub"}
            </p>
            {toggleError && (
              <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{toggleError}</span>
              </p>
            )}
          </div>
          <Switch
            id="update-check-enabled-switch"
            checked={enabled}
            disabled={saving}
            onCheckedChange={handleToggleEnabled}
          />
        </div>

        <div className="space-y-2 border-t pt-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">How to update</p>
          {status.updateAvailable && status.latestVersion ? (
            <p>
              Back up your data first, then update the image tag in your compose file or NAS
              container settings to{" "}
              <code className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
                ghcr.io/kyletaylored/home-cms:{imageTag}
              </code>{" "}
              and redeploy.
            </p>
          ) : (
            <p>
              When a newer version is out, back up your data first, update the image tag in your
              compose file or NAS container settings, and redeploy.
            </p>
          )}
          <pre className="overflow-x-auto rounded-md border bg-secondary px-3 py-2 font-mono text-xs text-foreground">
            <code>{"docker compose pull\ndocker compose up -d"}</code>
          </pre>
          {releaseUrl && (
            <p className="text-xs">
              <a
                href={releaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-(--touch-target) items-center gap-1 rounded-sm text-primary-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Release notes on GitHub
                <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            </p>
          )}
        </div>
      </SettingsSection>
    </div>
  );
}
