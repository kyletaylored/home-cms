"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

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
    try {
      const res = await fetch("/api/calendar/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: json.error?.message ?? "Calendar sync failed", variant: "destructive" });
      } else {
        toast({ title: `Synced ${json.data.synced} meals to your calendar` });
      }
    } finally {
      setSyncing(false);
    }
  }

  return (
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
  );
}
