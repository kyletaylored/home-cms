"use client";

import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { DEVICE_PAIRING_TTL_MINUTES, type CreateDeviceResponse, type Device } from "@home-cms/shared";
import { ConfirmDelete } from "@/components/confirm-delete";
import { QrCode } from "@/components/qr-code";
import { SettingsSection } from "@/components/settings-section";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

/** How often to look whether the new screen has used its link. */
const POLL_MS = 3_000;

function statusLine(device: Device, timeZone: string, hour12: boolean): string {
  if (device.status === "pending") return "Waiting for the tablet to open its setup link";
  if (device.status === "expired" || !device.lastSeenAt) return "The setup link expired before it was used";
  const seen = new Date(device.lastSeenAt).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12,
    timeZone,
  });
  return `Last used ${seen}`;
}

/** Settings > Screens: kitchen screens that work without a login, and the link that sets one up. */
export function ScreensSection({
  initialDevices,
  timeZone,
  hour12,
}: {
  initialDevices: Device[];
  timeZone: string;
  hour12: boolean;
}) {
  const { toast } = useToast();
  const [devices, setDevices] = useState(initialDevices);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<CreateDeviceResponse | null>(null);

  // Counts changes made here, so a list that was requested before one can't undo it.
  const changes = useRef(0);

  const setupId = setup?.device.id ?? null;
  const setupStatus = devices.find((device) => device.id === setupId)?.status;
  const waiting = setupStatus === "pending";

  // While a link is on screen, look whether the tablet has used it.
  useEffect(() => {
    if (!waiting) return;
    let stopped = false;
    const timer = setInterval(async () => {
      const changesBefore = changes.current;
      const res = await fetch("/api/devices").catch(() => null);
      if (!res?.ok) return;
      const json = (await res.json().catch(() => null)) as { data?: Device[] } | null;
      if (!stopped && changes.current === changesBefore && json?.data) setDevices(json.data);
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [waiting]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("Enter a name");
    setCreating(true);
    setError(null);
    const res = await fetch("/api/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as
      | { data?: CreateDeviceResponse; error?: { message?: string } }
      | null
      | undefined;
    setCreating(false);
    const created = json?.data;
    if (!created) return setError(json?.error?.message ?? "Couldn't reach the server. Try again");
    changes.current += 1;
    setSetup(created);
    setDevices((current) => [created.device, ...current]);
    setName("");
  }

  async function remove(device: Device) {
    const res = await fetch(`/api/devices/${device.id}`, { method: "DELETE" }).catch(() => null);
    // 404: already removed somewhere else.
    if (!res || (!res.ok && res.status !== 404)) {
      toast({ title: `Couldn't remove ${device.name}`, variant: "destructive" });
      return;
    }
    changes.current += 1;
    setDevices((current) => current.filter((other) => other.id !== device.id));
    if (setupId === device.id) setSetup(null);
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url); // only exists on https:// and localhost
      toast({ title: "Link copied" });
    } catch {
      toast({ title: "Couldn't copy the link. Select it and copy it yourself", variant: "destructive" });
    }
  }

  return (
    <SettingsSection
      id="screens"
      title="Screens"
      description="Set up a kitchen tablet with a link, so nobody has to sign in on it. It can tick off chores, tasks and lists, and it can't open Settings or change anything else."
    >
      <form onSubmit={add} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label="Screen name" error={error ?? undefined} className="flex-1">
          {(control) => (
            <Input
              {...control}
              value={name}
              maxLength={80}
              placeholder="Kitchen tablet"
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Button type="submit" variant="outline" loading={creating}>
          Add screen
        </Button>
      </form>

      {setup && setupStatus === "paired" && (
        <Alert variant="success" title={`${setup.device.name} is set up`} dismissible onDismiss={() => setSetup(null)} />
      )}
      {setup && setupStatus === "expired" && (
        <Alert variant="warning" title="The setup link expired" dismissible onDismiss={() => setSetup(null)}>
          Remove {setup.device.name} from the list and add it again
        </Alert>
      )}
      {setup && waiting && <SetupInstructions setup={setup} onCopy={() => void copyLink(setup.setupUrl)} />}

      {devices.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border">
          {devices.map((device) => (
            <li key={device.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="min-w-0 truncate">{device.name}</span>
                  {device.status === "pending" && <Badge variant="outline">Waiting</Badge>}
                  {device.status === "expired" && <Badge variant="outline">Expired</Badge>}
                </p>
                <p className="text-sm text-muted-foreground">
                  {statusLine(device, timeZone, hour12)}
                  {device.addedByName && ` · Added by ${device.addedByName}`}
                </p>
              </div>
              <ConfirmDelete
                name={device.name}
                title={`Remove ${device.name}`}
                description="It stops working at once. To use that tablet again, add it as a new screen."
                actionLabel="Remove screen"
                triggerLabel={`Remove ${device.name}`}
                onConfirm={() => void remove(device)}
              />
            </li>
          ))}
        </ul>
      )}
    </SettingsSection>
  );
}

function SetupInstructions({ setup, onCopy }: { setup: CreateDeviceResponse; onCopy: () => void }) {
  const { origin, hostname } = new URL(setup.setupUrl);
  const onlyHere = hostname === "localhost" || hostname === "127.0.0.1";
  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-secondary/50 p-4 sm:flex-row" data-testid="screen-setup">
      <QrCode
        text={setup.setupUrl}
        label={`QR code that sets up ${setup.device.name}`}
        className="h-44 w-44 shrink-0 self-center rounded-md sm:self-start"
      />
      <div className="min-w-0 flex-1 space-y-3 text-sm">
        <p className="font-medium">On the tablet, scan this code with the camera</p>
        <p>
          Or open <span className="font-medium break-all">{origin}/pair</span> and enter{" "}
          <span className="font-medium whitespace-nowrap tabular-nums" data-testid="screen-setup-code">
            {setup.code.slice(0, 3)}-{setup.code.slice(3)}
          </span>
        </p>
        <div className="flex gap-2">
          <Input readOnly value={setup.setupUrl} aria-label="Setup link" onFocus={(event) => event.target.select()} />
          <Button type="button" variant="outline" onClick={onCopy}>
            <Copy className="h-4 w-4" />
            Copy link
          </Button>
        </div>
        {onlyHere && (
          <Alert variant="warning" title="Another device can't open this address">
            Open Settings at your server&apos;s own address, such as http://192.168.1.50:4663, and add the screen there
          </Alert>
        )}
        <p className="text-muted-foreground">
          It works once, within {DEVICE_PAIRING_TTL_MINUTES} minutes. Anyone who has it can set up a screen, so only open it
          on the tablet. You won&apos;t see it again after you leave this page.
        </p>
      </div>
    </div>
  );
}
