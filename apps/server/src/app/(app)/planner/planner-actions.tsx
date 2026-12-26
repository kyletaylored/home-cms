"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

interface SyncFeedback {
  variant: "error" | "warning";
  title: string;
  message: string;
  needsReconnect: boolean;
}

const RECONNECT_HINT_RE = /reconnect|not connected|not linked|authorization expired|revoked|401/i;

export function PlannerActions({
  planId,
  weekStart,
  entries,
}: {
  planId: string;
  weekStart: string;
  /** The server-rendered week entries; only used to tell when a refresh has landed. */
  entries: unknown[];
}) {
  const refresh = useReliableRefresh(entries);
  const { toast } = useToast();
  const [filling, setFilling] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<SyncFeedback | null>(null);

  async function fillWeek() {
    setFilling(true);
    try {
      const res = await fetch(`/api/meal-plans/${planId}/autofill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overwriteExisting: false }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: json.error?.message ?? "Failed to fill week", variant: "destructive" });
      } else {
        toast({ title: `Added ${json.data.length} meals to your plan` });
        refresh();
      }
    } finally {
      setFilling(false);
    }
  }

  async function publishToCalendar() {
    setSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await fetch("/api/calendar/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const message = json?.error?.message ?? "Google Calendar sync failed. Try again in a moment.";
        setSyncFeedback({
          variant: "error",
          title: "Couldn't publish to Google Calendar",
          message,
          needsReconnect: RECONNECT_HINT_RE.test(message),
        });
        toast({ title: message, variant: "destructive" });
        return;
      }

      const synced = Number(json?.data?.synced ?? 0);
      const failed = Number(json?.data?.failed ?? 0);
      if (failed > 0 && synced === 0) {
        const message =
          failed === 1
            ? "1 meal failed to sync to Google Calendar."
            : `${failed} meals failed to sync to Google Calendar.`;
        setSyncFeedback({
          variant: "error",
          title: "Google Calendar sync failed",
          message,
          needsReconnect: false,
        });
        toast({ title: message, variant: "destructive" });
        return;
      }
      if (failed > 0) {
        const message = `Synced ${synced} ${synced === 1 ? "meal" : "meals"}, but ${failed} failed to push to Google Calendar.`;
        setSyncFeedback({
          variant: "warning",
          title: "Some meals didn't sync",
          message,
          needsReconnect: false,
        });
        toast({ title: message });
        return;
      }

      toast({ title: `Synced ${synced} ${synced === 1 ? "meal" : "meals"} to your calendar` });
    } catch {
      const message = "Couldn't reach the server to sync your calendar.";
      setSyncFeedback({
        variant: "error",
        title: "Couldn't publish to Google Calendar",
        message,
        needsReconnect: false,
      });
      toast({ title: message, variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={fillWeek} disabled={filling}>
          {filling ? "Filling" : "Fill my week"}
        </Button>
        <Button variant="outline" onClick={publishToCalendar} disabled={syncing}>
          {syncing ? "Publishing" : "Publish to calendar"}
        </Button>
        <Button variant="outline" asChild>
          <a href={`/api/meal-plans/${planId}/export`} download>
            Export .ics
          </a>
        </Button>
      </div>
      {syncFeedback && (
        <Alert
          variant={syncFeedback.variant}
          title={syncFeedback.title}
          dismissible={syncFeedback.variant === "warning"}
          onDismiss={() => setSyncFeedback(null)}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" loading={syncing} onClick={publishToCalendar}>
                Retry sync
              </Button>
              {syncFeedback.needsReconnect && (
                <Button type="button" variant="outline" size="sm" asChild>
                  <Link href="/profile">Reconnect Google</Link>
                </Button>
              )}
            </div>
          }
        >
          {syncFeedback.message}
        </Alert>
      )}
    </div>
  );
}
