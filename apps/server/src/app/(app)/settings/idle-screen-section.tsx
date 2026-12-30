"use client";

import { useState } from "react";
import Link from "next/link";
import { IDLE_DELAYS, parseIdleScreen, type IdleScreenSettings } from "@home-cms/shared";
import { SettingsSection } from "@/components/settings-section";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

const DEFAULT_NIGHT = { from: "22:00", to: "06:00" };
const delayLabel = (minutes: number) => (minutes === 0 ? "Never" : `After ${minutes} minutes`);

/** Settings > Idle screen: what a kitchen screen does when nobody touches it. */
export function IdleScreenSection({ settings }: { settings: Record<string, string> }) {
  const refresh = useReliableRefresh(settings);
  const { toast } = useToast();
  const [saved, setSaved] = useState(() => parseIdleScreen(settings.idle_screen));
  const [idle, setIdle] = useState(saved);
  const [saving, setSaving] = useState(false);
  const change = (part: Partial<IdleScreenSettings>) => setIdle((current) => ({ ...current, ...part }));
  const { delayMinutes, night } = idle;
  const complete = night === null || Boolean(night.from && night.to);
  const delays = [...new Set([...IDLE_DELAYS, saved.delayMinutes])].sort((a, b) => a - b);

  async function save() {
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idle_screen: JSON.stringify(idle) }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) return void toast({ title: "Couldn't save the idle screen", variant: "destructive" });
    setSaved(idle);
    toast({ title: "Idle screen saved" });
    refresh();
  }

  return (
    <SettingsSection
      id="idle-screen"
      title="Idle screen"
      description="When nobody uses a kitchen screen, it shows your family's photos with the time and the next event. A tap goes back to Home."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Show photos">
          {(control) => (
            <Select value={String(delayMinutes)} onValueChange={(value) =>
                // The times are hidden with "Never", so a half-filled one can't stay behind.
                change({ delayMinutes: Number(value), ...(value === "0" && !complete ? { night: saved.night } : {}) })
              }>
              <SelectTrigger {...control}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {delays.map((minutes) => (
                  <SelectItem key={minutes} value={String(minutes)}>
                    {delayLabel(minutes)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label="At night">
          {(control) => (
            <Select
              value={night ? "clock" : "photos"}
              onValueChange={(value) => change({ night: value === "clock" ? (saved.night ?? DEFAULT_NIGHT) : null })}
              disabled={delayMinutes === 0}
            >
              <SelectTrigger {...control}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="photos">Photos, like in the day</SelectItem>
                <SelectItem value="clock">Only a dim clock</SelectItem>
              </SelectContent>
            </Select>
          )}
        </Field>
        {night && delayMinutes > 0 && (
          <>
            <Field label="Night starts">
              {(control) => (
                <Input {...control} type="time" value={night.from} onChange={(e) => change({ night: { ...night, from: e.target.value } })} />
              )}
            </Field>
            <Field label="Night ends">
              {(control) => (
                <Input {...control} type="time" value={night.to} onChange={(e) => change({ night: { ...night, to: e.target.value } })} />
              )}
            </Field>
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={save}
          loading={saving}
          disabled={JSON.stringify(idle) === JSON.stringify(saved) || !complete}
        >
          Save idle screen
        </Button>
        <Button asChild variant="outline">
          <Link href="/family/photos">Choose photos</Link>
        </Button>
      </div>
    </SettingsSection>
  );
}
