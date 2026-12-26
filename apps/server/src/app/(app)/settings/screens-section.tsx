"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MonitorSmartphone, Trash2 } from "lucide-react";
import type { DeviceStatus } from "@home-cms/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

export interface ScreenItem {
  id: string;
  name: string;
  addedByMemberId: string | null;
  addedByName?: string | null;
  lastSeenAt: string | null;
  createdAt: string | null;
  revokedAt: string | null;
  status: DeviceStatus;
  pendingExpiresAt?: string | null;
}

interface PendingPairing {
  device: ScreenItem;
  code: string;
  setupUrl: string;
  expiresAt: string;
}

function formatCode(code: string): string {
  const clean = code.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return clean.length === 6 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

function formatLastSeen(value: string | null, timeZone: string, hour12: boolean): string {
  if (!value) return "Never connected";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never connected";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12,
      timeZone,
    }).format(date);
  } catch {
    return date.toLocaleString("en-US");
  }
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function statusBadge(status: DeviceStatus): { label: string; variant: "secondary" | "outline" | "destructive" } {
  switch (status) {
    case "paired":
      return { label: "Connected", variant: "secondary" };
    case "pending":
      return { label: "Waiting to pair", variant: "outline" };
    case "expired":
      return { label: "Code expired", variant: "outline" };
    case "revoked":
      return { label: "Revoked", variant: "destructive" };
  }
}

export function ScreensSection({
  initialDevices,
  timeZone = "UTC",
  hour12 = true,
}: {
  initialDevices: ScreenItem[];
  timeZone?: string;
  hour12?: boolean;
}) {
  const { toast } = useToast();
  const [devices, setDevices] = useState<ScreenItem[]>(initialDevices);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingPairing | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ScreenItem | null>(null);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  const remainingMs = pending ? new Date(pending.expiresAt).getTime() - nowMs : 0;
  const pairingExpired = Boolean(pending && remainingMs <= 0);

  async function refreshDevices() {
    const res = await fetch("/api/devices");
    const json = await res.json().catch(() => null);
    if (res.ok && Array.isArray(json?.data)) {
      setDevices(json.data);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("Enter a name for this screen");
      return;
    }
    setFormError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) {
        setFormError(json?.error?.message ?? "Could not create a setup link. Try again.");
        return;
      }
      setPending(json.data);
      setNowMs(Date.now());
      setName("");
      setCopiedUrl(false);
      setCopiedCode(false);
      setDevices((prev) => [json.data.device, ...prev]);
      toast({ variant: "success", title: "Setup link created" });
    } catch {
      setFormError("Could not reach the server. Try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleCopy(text: string, kind: "url" | "code") {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === "url") {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      } else {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2000);
      }
      toast({ variant: "success", title: kind === "url" ? "Link copied" : "Code copied" });
    } catch {
      toast({ variant: "destructive", title: "Could not copy to clipboard" });
    }
  }

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const res = await fetch(`/api/devices/${encodeURIComponent(revokeTarget.id)}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          variant: "destructive",
          title: json?.error?.message ?? "Could not revoke screen",
        });
        return;
      }
      if (pending?.device.id === revokeTarget.id) {
        setPending(null);
      }
      setRevokeTarget(null);
      await refreshDevices();
      toast({ variant: "success", title: "Screen revoked" });
    } catch {
      toast({ variant: "destructive", title: "Could not reach the server" });
    } finally {
      setRevoking(false);
    }
  }

  return (
    <Card id="screens" className="scroll-mt-20">
      <CardHeader>
        <CardTitle className="text-base">Screens</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-sm text-muted-foreground">
          Connect a kitchen tablet or wall display with a one-time link instead of signing in with a
          password. Paired screens stay in kiosk mode and cannot open settings, users, or backups.
        </p>

        <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Field label="Screen name" htmlFor="new-screen-name" error={formError ?? undefined}>
              <Input
                id="new-screen-name"
                placeholder="Kitchen tablet"
                maxLength={80}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError(null);
                }}
              />
            </Field>
          </div>
          <Button type="submit" loading={creating} className="w-full sm:w-auto">
            Add screen
          </Button>
        </form>

        {pending && (
          <div className="space-y-4 rounded-lg border border-border bg-secondary p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MonitorSmartphone className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                <span className="text-sm font-medium">{pending.device.name}</span>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {pairingExpired
                  ? "Code expired"
                  : `Expires in ${formatRemaining(remainingMs)}`}
              </span>
            </div>

            {pairingExpired ? (
              <Alert variant="warning">
                <AlertDescription>
                  This setup link expired before it was used. Create a new link to connect the
                  screen.
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Setup code</p>
                    <p className="text-3xl font-medium tracking-wider tabular-nums">
                      {formatCode(pending.code)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopy(formatCode(pending.code), "code")}
                  >
                    {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedCode ? "Copied" : "Copy code"}
                  </Button>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Setup link (open on the tablet)</p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      readOnly
                      value={pending.setupUrl}
                      aria-label="Setup link"
                      className="min-w-0 flex-1 bg-card text-sm"
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleCopy(pending.setupUrl, "url")}
                      className="w-full sm:w-auto"
                    >
                      {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copiedUrl ? "Copied" : "Copy link"}
                    </Button>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  This code and link work once and expire after 10 minutes. Save or share it now —
                  it will not be shown again after you leave this page.
                </p>
              </>
            )}
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-sm font-medium">Connected screens</h3>
          {devices.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              No screens connected yet. Add a screen above to create a setup link.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {devices.map((device) => {
                const badge = statusBadge(device.status);
                const canRevoke = device.status !== "revoked";
                return (
                  <li
                    key={device.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">{device.name}</span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {device.status === "paired"
                          ? `Last seen ${formatLastSeen(device.lastSeenAt, timeZone, hour12)}`
                          : device.status === "revoked"
                            ? "Access removed"
                            : device.status === "expired"
                              ? "Setup code expired before pairing"
                              : "Ready to pair"}
                        {device.addedByName ? ` · Added by ${device.addedByName}` : ""}
                      </p>
                    </div>

                    {canRevoke && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setRevokeTarget(device)}
                        aria-label={`Revoke ${device.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                        Revoke
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>

      <AlertDialog open={Boolean(revokeTarget)} onOpenChange={(open) => !open && setRevokeTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke {revokeTarget?.name}</AlertDialogTitle>
            <AlertDialogDescription>
              This disconnects the screen immediately and cannot be undone. To use that tablet
              again, create a new setup link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revoking}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmRevoke();
              }}
              disabled={revoking}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {revoking ? "Revoking..." : "Revoke screen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
