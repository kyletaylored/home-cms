"use client";

import { useState } from "react";
import Link from "next/link";
import { formatPairingCode, type Device, type DeviceRequest } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function ApproveForm({ request }: { request: DeviceRequest }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const [approved, setApproved] = useState<Device | null>(null);

  async function approve(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("Enter a name");
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/devices/requests/${request.code}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { data?: Device; error?: { message?: string } } | null | undefined;
    setSaving(false);
    if (json?.data) return setApproved(json.data);
    // Without an answer it may still have worked, and then a second try finds no tablet waiting.
    if (!json?.error || (lost && res?.status === 404)) {
      setLost(true);
      return setError("The server didn't answer, so it may still have worked. Look at the tablet before you try again");
    }
    setError(json.error.message ?? "Something went wrong. Try again");
  }

  if (approved) {
    return (
      <div className="space-y-4">
        <Alert variant="success" title={`${approved.name} is approved`}>
          The tablet opens Home in a few seconds
        </Alert>
        <Button asChild variant="outline" className="w-full">
          <Link href="/settings#screens">See all screens</Link>
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={approve} className="space-y-4">
      <div className="rounded-lg bg-background p-4 text-center">
        <p className="text-sm text-muted-foreground">{request.deviceLabel}</p>
        <p className="text-3xl font-semibold tabular-nums">{formatPairingCode(request.code)}</p>
      </div>
      <p className="text-sm text-muted-foreground">
        Only continue if the tablet in front of you shows this code. It will see your family&apos;s plans without signing in.
      </p>
      <Field label="Screen name" error={error ?? undefined}>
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
      <Button type="submit" className="w-full" loading={saving}>
        Set up this screen
      </Button>
    </form>
  );
}
