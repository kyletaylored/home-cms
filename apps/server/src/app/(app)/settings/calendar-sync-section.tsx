"use client";

import { useEffect, useState } from "react";
import type { ScheduledJob } from "@home-cms/shared";
import { sanitizeCalendarSyncError } from "@/lib/calendar/syncError";
import { SettingsSection } from "@/components/settings-section";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";

interface GoogleCalendar {
  id: string;
  summary: string;
  primary: boolean;
}

interface SyncState {
  enabled: boolean;
  calendarId: string | null;
  ownerName: string | null;
  /** The signed-in admin's own Google account runs the sync. */
  isOwner: boolean;
}

const CONNECT_URL = "/api/google-auth/signin/google-calendar?callbackUrl=/settings";

/** Settings > Google Calendar: turns two-way sync on, with one of the signed-in admin's calendars. */
export function CalendarSyncSection({
  oauthConfigured,
  connected,
  timeZoneIsDefault = false,
  initial,
}: {
  oauthConfigured: boolean;
  /** The signed-in admin has connected a Google account. */
  connected: boolean;
  /** The household is still on UTC, which is what it starts with when nobody chose a time zone. */
  timeZoneIsDefault?: boolean;
  initial: SyncState;
}) {
  const { toast } = useToast();
  const [sync, setSync] = useState(initial);
  const [calendars, setCalendars] = useState<GoogleCalendar[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [choice, setChoice] = useState(initial.isOwner ? (initial.calendarId ?? "") : "");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"on" | "off" | null>(null);
  const canChoose = oauthConfigured && connected;

  useEffect(() => {
    if (!canChoose) return;
    let stopped = false;
    void (async () => {
      const res = await fetch("/api/calendar/list").catch(() => null);
      const json = await res?.json().catch(() => null);
      if (stopped) return;
      if (!res?.ok || !Array.isArray(json?.data)) {
        setListError(json?.error?.message ?? "Couldn't load your Google calendars");
        return;
      }
      setCalendars(json.data as GoogleCalendar[]);
    })();
    return () => {
      stopped = true;
    };
  }, [canChoose]);

  async function save(body: { enabled: boolean; calendarId?: string }): Promise<boolean> {
    const res = await fetch("/api/settings/calendar-sync", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok || !json?.data) {
      toast({
        title: body.enabled ? "Couldn't turn on calendar sync" : "Couldn't turn off calendar sync",
        description: json?.error?.message,
        variant: "destructive",
      });
      return false;
    }
    setSync({ ...json.data, isOwner: body.enabled ? true : sync.isOwner });
    return true;
  }

  async function turnOn() {
    setSaving("on");
    setSyncError(null);
    if (await save({ enabled: true, calendarId: choice })) {
      const res = await fetch("/api/jobs/calendar-sync/run", { method: "POST" }).catch(() => null);
      const job = (await res?.json().catch(() => null))?.data as ScheduledJob | undefined;
      if (job?.lastStatus === "failed") setSyncError(sanitizeCalendarSyncError(job.lastError).message);
      else toast({ title: "Calendar sync is on", description: "Home CMS syncs every 5 minutes." });
    }
    setSaving(null);
  }

  async function turnOff() {
    setSaving("off");
    setSyncError(null);
    if (await save({ enabled: false })) {
      toast({ title: "Calendar sync is off", description: "Events already synced stay in both calendars." });
    }
    setSaving(null);
  }

  const isCurrent = sync.enabled && sync.isOwner && choice === sync.calendarId;
  const replacesCalendar = sync.calendarId !== null && choice !== "" && choice !== sync.calendarId;

  return (
    <SettingsSection
      id="google-calendar"
      title="Google Calendar"
      description="Keep the household calendar and one Google calendar the same, in both directions. Meals and tasks are sent to Google too."
    >
      {sync.enabled && (
        <p className="text-sm">
          {sync.ownerName
            ? `Sync is on, with ${sync.isOwner ? "your" : `${sync.ownerName}'s`} Google account.`
            : "Sync is on, but nobody's Google account is connected to it. Choose a calendar to start it again."}
        </p>
      )}
      {!oauthConfigured && (
        <p className="text-sm text-muted-foreground">
          First add a Google OAuth client under{" "}
          <a href="#google-oauth" className="font-medium text-primary-text underline underline-offset-4">
            Google OAuth
          </a>
          .
        </p>
      )}
      {oauthConfigured && !connected && (
        <Button asChild variant="outline">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler that goes on to Google, not a page */}
          <a href={CONNECT_URL}>Connect with Google</a>
        </Button>
      )}
      {canChoose && timeZoneIsDefault && (
        <Alert variant="warning" title="Check the household's time zone first">
          It is set to UTC. Unless that is right, choose yours under{" "}
          <a href="#household" className="font-medium underline underline-offset-4">
            Household
          </a>
          , or meals and new events land at the wrong time in Google
        </Alert>
      )}
      {listError && (
        <Alert
          variant="error"
          title="Can't show your calendars"
          action={
            <Button asChild variant="outline" size="sm">
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler that goes on to Google, not a page */}
              <a href={CONNECT_URL}>Reconnect Google</a>
            </Button>
          }
        >
          {listError}
        </Alert>
      )}
      {syncError && (
        <Alert variant="error" title="The first sync failed">
          {syncError} Home CMS tries again every 5 minutes
        </Alert>
      )}
      {canChoose && !listError && (
        <>
          {!isCurrent && (
            <Alert variant="info" title="Everyone in the household will see this calendar">
              They can change and delete its events too, in Home CMS and in Google. Private events stay out. A separate
              family calendar works best
            </Alert>
          )}
          <Field
            label="Calendar"
            helper={
              replacesCalendar
                ? "Events that came from the calendar used before will leave Home CMS. They stay in Google."
                : "Calendars you can change in your Google account"
            }
          >
            {(control) => (
              <Select value={choice} onValueChange={setChoice} disabled={!calendars || saving !== null}>
                <SelectTrigger {...control} className="w-full sm:w-80">
                  <SelectValue placeholder={calendars ? "Choose a calendar" : "Loading your calendars"} />
                </SelectTrigger>
                <SelectContent>
                  {(calendars ?? []).map((calendar) => (
                    <SelectItem key={calendar.id} value={calendar.id}>
                      {calendar.primary ? `${calendar.summary} (main calendar)` : calendar.summary}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
        </>
      )}
      {(canChoose || sync.enabled) && (
        <div className="flex flex-wrap gap-2">
          {canChoose && !listError && !isCurrent && (
            <Button type="button" loading={saving === "on"} disabled={!choice || saving !== null} onClick={turnOn}>
              {sync.enabled ? "Use this calendar" : "Turn on sync"}
            </Button>
          )}
          {sync.enabled && (
            <Button
              type="button"
              variant="outline"
              loading={saving === "off"}
              disabled={saving !== null}
              onClick={turnOff}
            >
              Turn off sync
            </Button>
          )}
        </div>
      )}
    </SettingsSection>
  );
}
