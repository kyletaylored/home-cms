"use client";

import { useState } from "react";
import type { NotificationChoice } from "@home-cms/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";

/** A switch for each kind of notification. Each one saves on its own. */
export function NotificationChoices({ initial }: { initial: NotificationChoice[] }) {
  const { toast } = useToast();
  const [choices, setChoices] = useState(initial);

  const show = (type: string, enabled: boolean) =>
    setChoices((all) => all.map((choice) => (choice.type === type ? { ...choice, enabled } : choice)));

  async function change(type: string, enabled: boolean) {
    show(type, enabled);
    const res = await fetch("/api/notifications/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, enabled }),
    }).catch(() => null);
    if (res?.ok) return;
    show(type, !enabled);
    toast({ title: "Your choice couldn't be saved. Try again", variant: "destructive" });
  }

  return (
    <Card>
      <CardContent className="py-2">
        <ul className="divide-y divide-border">
          {choices.map(({ type, label, description, enabled }) => (
            <li key={type} className="flex items-center justify-between gap-4 py-3">
              <label htmlFor={`notify-${type}`} className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-sm text-muted-foreground">{description}</span>
              </label>
              <Switch id={`notify-${type}`} checked={enabled} onCheckedChange={(on) => change(type, on)} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
