"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus, Download, MoreHorizontal } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/use-toast";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

interface SyncFeedback {
  variant: "error" | "warning";
  title: string;
  message: string;
  needsReconnect: boolean;
}

// The API only sends its own fixed messages here, and both of the ones that need a new sign-in match.
const RECONNECT_HINT_RE = /reconnect|not connected/i;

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
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="h-12 w-12" loading={syncing} aria-label="More planner actions">
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void publishToCalendar()}>
              <CalendarPlus className="h-4 w-4" aria-hidden />
              Publish to calendar
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`/api/meal-plans/${planId}/export`} download>
                <Download className="h-4 w-4" aria-hidden />
                Export .ics
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button size="lg" onClick={fillWeek} loading={filling}>
          Fill my week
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
