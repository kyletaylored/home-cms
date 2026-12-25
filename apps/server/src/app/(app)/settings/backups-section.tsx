"use client";

import { useState } from "react";
import { Check, CircleAlert, Download, HardDriveDownload, Loader2 } from "lucide-react";
import {
  BACKUP_MAX_RETENTION,
  BACKUP_MIN_RETENTION,
  type BackupFrequency,
  type BackupOverview,
  type RunBackupResponse,
} from "@home-cms/shared";
import { SettingsSection } from "@/components/settings-section";
import { EmptyState } from "@/components/empty-state";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/use-toast";

const FREQUENCY_LABELS: Record<BackupFrequency, string> = {
  hourly: "Hourly",
  daily: "Daily (2:00 AM)",
  weekly: "Weekly (Sundays, 2:00 AM)",
};

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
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
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12,
    }).format(date);
  }
}

function LastRunBadge({ overview, running }: { overview: BackupOverview; running: boolean }) {
  if (running || overview.lastRun.status === "running") {
    return (
      <Badge variant="outline">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
        Running
      </Badge>
    );
  }
  if (overview.lastRun.status === "success") {
    return (
      <Badge variant="default">
        <Check className="h-3 w-3" aria-hidden />
        Succeeded
      </Badge>
    );
  }
  if (overview.lastRun.status === "failed") {
    return (
      <Badge variant="destructive">
        <CircleAlert className="h-3 w-3" aria-hidden />
        Failed
      </Badge>
    );
  }
  return <Badge variant="outline">Not run yet</Badge>;
}

export function BackupsSection({
  initialOverview,
  hour12 = true,
}: {
  initialOverview: BackupOverview;
  hour12?: boolean;
}) {
  const { toast } = useToast();
  const [overview, setOverview] = useState<BackupOverview>(initialOverview);
  const [enabled, setEnabled] = useState<boolean>(initialOverview.settings.enabled);
  const [frequency, setFrequency] = useState<BackupFrequency>(initialOverview.settings.frequency);
  const [retentionInput, setRetentionInput] = useState<string>(
    String(initialOverview.settings.retentionCount),
  );
  const [destinationInput, setDestinationInput] = useState<string>(
    initialOverview.settings.destinationDir ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [retentionError, setRetentionError] = useState<string | null>(null);
  const [destinationError, setDestinationError] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  async function saveSettings(patch: {
    enabled?: boolean;
    frequency?: BackupFrequency;
    retentionCount?: number;
    destinationDir?: string | null;
  }): Promise<boolean> {
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/backups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const message = json?.error?.message || "Couldn't save backup settings";
        setFormError(message);
        toast({ title: "Couldn't save backup settings", description: message, variant: "destructive" });
        return false;
      }
      if (json?.data) {
        const next = json.data as BackupOverview;
        setOverview(next);
        setEnabled(next.settings.enabled);
        setFrequency(next.settings.frequency);
        setRetentionInput(String(next.settings.retentionCount));
        setDestinationInput(next.settings.destinationDir ?? "");
      }
      toast({ title: "Backup settings saved" });
      return true;
    } catch {
      const message = "Couldn't reach the server";
      setFormError(message);
      toast({ title: "Couldn't save backup settings", description: message, variant: "destructive" });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleEnabled(next: boolean) {
    setEnabled(next);
    const saved = await saveSettings({ enabled: next });
    if (!saved) setEnabled(overview.settings.enabled);
  }

  async function handleFrequencyChange(next: string) {
    const freq = next as BackupFrequency;
    setFrequency(freq);
    const saved = await saveSettings({ frequency: freq });
    if (!saved) setFrequency(overview.settings.frequency);
  }

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    setRetentionError(null);
    setDestinationError(null);
    setFormError(null);

    const trimmedRetention = retentionInput.trim();
    const parsedRetention = Number.parseInt(trimmedRetention, 10);
    if (
      !/^\d+$/.test(trimmedRetention) ||
      !Number.isFinite(parsedRetention) ||
      parsedRetention < BACKUP_MIN_RETENTION ||
      parsedRetention > BACKUP_MAX_RETENTION
    ) {
      setRetentionError(`Enter a whole number from ${BACKUP_MIN_RETENTION} to ${BACKUP_MAX_RETENTION}`);
      return;
    }

    const trimmedDest = destinationInput.trim();
    await saveSettings({
      retentionCount: parsedRetention,
      destinationDir: trimmedDest ? trimmedDest : null,
    });
  }

  async function handleBackupNow() {
    setRunning(true);
    setRunError(null);
    try {
      const res = await fetch("/api/backups/run", { method: "POST" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          res.status === 409
            ? "A backup is already running"
            : json?.error?.message || "Couldn't start backup";
        setRunError(message);
        toast({ title: "Couldn't start backup", description: message, variant: "destructive" });
        return;
      }

      const payload = json?.data as RunBackupResponse | undefined;
      if (payload?.overview) {
        setOverview(payload.overview);
      }
      if (payload?.job.lastStatus === "failed") {
        const message = payload.job.lastError ?? "Check the error details below";
        setRunError(message);
        toast({ title: "Backup failed", description: message, variant: "destructive" });
      } else {
        toast({ title: "Backup completed and verified" });
      }
    } catch {
      const message = "Couldn't reach the server";
      setRunError(message);
      toast({ title: "Couldn't start backup", description: message, variant: "destructive" });
    } finally {
      setRunning(false);
    }
  }

  const integrityText =
    overview.lastRun.integrityStatus === "ok"
      ? "Verified"
      : overview.lastRun.integrityStatus === "failed"
        ? "Failed"
        : "Not checked yet";

  const scheduleText = overview.settings.enabled
    ? `${overview.scheduleLabel} (${overview.timeZone})`
    : "Disabled";

  return (
    <div id="backups" className="scroll-mt-20">
      <SettingsSection
        title="Backups"
        description="Automatic verified archives of your database and uploaded photos. Old backups are only pruned after the new one passes SQLite integrity check"
      >
        <Alert variant="warning" title="Keep ENCRYPTION_KEY separately">
          <p>
            Backups do not include <code className="font-mono text-xs">ENCRYPTION_KEY</code> or{" "}
            <code className="font-mono text-xs">.env</code>. Store your{" "}
            <code className="font-mono text-xs">ENCRYPTION_KEY</code> somewhere safe outside the
            server so saved API keys can be decrypted after restoring onto a new machine.
          </p>
        </Alert>

        {overview.sameDiskWarning && (
          <Alert variant="warning" title="Same disk as your data folder">
            <p>{overview.sameDiskWarning}</p>
          </Alert>
        )}

        {overview.destinationError && (
          <Alert variant="error" title="Backup folder problem">
            <p>{overview.destinationError}</p>
          </Alert>
        )}

        {overview.lastRun.status === "failed" && overview.lastRun.error && (
          <Alert variant="error" title="Last backup failed">
            <p>{overview.lastRun.error}</p>
          </Alert>
        )}

        <div className="space-y-4 rounded-md border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-foreground">Latest backup</p>
                <LastRunBadge overview={overview} running={running} />
              </div>
              <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                <div className="flex gap-1">
                  <dt>Last run:</dt>
                  <dd className="text-foreground">
                    {formatTimestamp(overview.lastRun.startedAt, overview.timeZone, hour12)}
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt>Integrity:</dt>
                  <dd className="text-foreground">{integrityText}</dd>
                </div>
                <div className="flex gap-1">
                  <dt>Size:</dt>
                  <dd className="text-foreground">{formatBytes(overview.lastRun.latestSizeBytes)}</dd>
                </div>
                <div className="flex gap-1">
                  <dt>Schedule:</dt>
                  <dd className="text-foreground">{scheduleText}</dd>
                </div>
                <div className="flex gap-1">
                  <dt>Next run:</dt>
                  <dd className="text-foreground">
                    {overview.settings.enabled
                      ? formatTimestamp(overview.nextRunAt, overview.timeZone, hour12)
                      : "Paused"}
                  </dd>
                </div>
              </dl>
              {overview.lastRun.status === "success" && overview.lastRun.summary && (
                <p className="text-xs text-muted-foreground">{overview.lastRun.summary}</p>
              )}
              {runError && overview.lastRun.status !== "failed" && (
                <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
                  <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{runError}</span>
                </p>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full shrink-0 sm:w-auto"
              loading={running}
              disabled={saving || overview.lastRun.status === "running"}
              onClick={handleBackupNow}
            >
              <HardDriveDownload aria-hidden />
              Back up now
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t pt-4">
          <div className="space-y-0.5">
            <Label htmlFor="backup-enabled-switch">Automatic backups</Label>
            <p className="text-xs text-muted-foreground">
              Creates a verified backup on the schedule below
            </p>
          </div>
          <Switch
            id="backup-enabled-switch"
            checked={enabled}
            disabled={saving}
            onCheckedChange={handleToggleEnabled}
          />
        </div>

        <div className="space-y-4">
          <Field label="Frequency" helper="Runs in your household time zone">
            {(control) => (
              <Select
                value={frequency}
                onValueChange={handleFrequencyChange}
                disabled={saving}
              >
                <SelectTrigger {...control} className="w-full sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(FREQUENCY_LABELS) as BackupFrequency[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {FREQUENCY_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>

          <form onSubmit={handleSaveForm} className="space-y-4">
            <Field
              label="Backups to keep"
              helper={`Keep between ${BACKUP_MIN_RETENTION} and ${BACKUP_MAX_RETENTION} verified archives`}
              error={retentionError}
            >
              {(control) => (
                <Input
                  {...control}
                  type="number"
                  min={BACKUP_MIN_RETENTION}
                  max={BACKUP_MAX_RETENTION}
                  step={1}
                  className="w-full tabular-nums sm:w-32"
                  value={retentionInput}
                  disabled={saving}
                  onChange={(e) => {
                    setRetentionInput(e.target.value);
                    setRetentionError(null);
                  }}
                />
              )}
            </Field>

            <Field
              label="Destination folder"
              helper={
                overview.settings.envBackupDir
                  ? `Leave blank to use BACKUP_DIR (${overview.settings.envBackupDir}). Currently saving to ${overview.effectiveDestinationDir}`
                  : `Optional absolute path, such as a second mounted disk. Leave blank for ${overview.defaultDestinationDir}`
              }
              error={destinationError}
            >
              {(control) => (
                <Input
                  {...control}
                  type="text"
                  placeholder={overview.settings.envBackupDir ?? overview.defaultDestinationDir}
                  value={destinationInput}
                  disabled={saving}
                  onChange={(e) => {
                    setDestinationInput(e.target.value);
                    setDestinationError(null);
                  }}
                />
              )}
            </Field>

            {formError && (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-destructive">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{formError}</span>
              </p>
            )}

            <Button type="submit" loading={saving} className="w-full sm:w-auto">
              Save backup settings
            </Button>
          </form>
        </div>

        <div className="space-y-3 border-t pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-medium text-foreground">Stored backups</h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {overview.backups.length} {overview.backups.length === 1 ? "archive" : "archives"}
            </span>
          </div>

          {overview.backups.length === 0 ? (
            <EmptyState
              variant="first-use"
              title="No backups yet"
              description="Run a backup now to create your first verified archive"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Archive</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead numeric>Size</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.backups.map((backup) => (
                  <TableRow key={backup.filename}>
                    <TableCell className="font-mono text-xs text-foreground">
                      {backup.filename}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                      {formatTimestamp(backup.createdAt, overview.timeZone, hour12)}
                    </TableCell>
                    <TableCell numeric className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatBytes(backup.sizeBytes)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <a
                          href={`/api/backups/${encodeURIComponent(backup.filename)}/download`}
                          download={backup.filename}
                        >
                          <Download aria-hidden />
                          Download
                        </a>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </SettingsSection>
    </div>
  );
}
