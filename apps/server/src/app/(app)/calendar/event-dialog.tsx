"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import type { CalendarEvent } from "@home-cms/shared";
import type { CalendarMember } from "./types";

interface Draft {
  title: string;
  date: string;
  startTime: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  assignedMemberId: string;
  location: string;
  description: string;
  // How the stored values were shaped, so save() can write them back the same way:
  //  - local: offset-less wall-clock "YYYY-MM-DDTHH:MM:SS" (events created here)
  //  - offset: Google dateTime with a UTC offset; the offset is kept and re-appended
  //  - bare: Google all-day, a bare "YYYY-MM-DD" date with an EXCLUSIVE end date
  shape: "local" | "offset" | "bare";
  startOffset: string;
  endOffset: string;
}

const OFFSET_RE = /(Z|[+-]\d{2}:\d{2})$/;
const BARE_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Returns "" for an empty or invalid date (e.g. while the user is clearing the field), never throws.
function shiftDate(date: string, days: number): string {
  if (!BARE_DATE_RE.test(date)) return "";
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// startAt/endAt are stored as ISO strings; the form edits the wall-clock parts
// (for offset values that is the wall-clock in the event's own zone). Known limit: an offset-shaped event keeps
// its original offset when moved to another date, so moving it across a DST change shifts it by an hour; the
// event's IANA zone isn't stored, so the right offset for the new date can't be computed here.
function toDraft(event: CalendarEvent): Draft {
  const bare = BARE_DATE_RE.test(event.startAt) && BARE_DATE_RE.test(event.endAt);
  const startOffset = bare ? "" : (event.startAt.slice(11).match(OFFSET_RE)?.[1] ?? "");
  const endOffset = bare ? "" : (event.endAt.slice(11).match(OFFSET_RE)?.[1] ?? "");
  const date = event.startAt.slice(0, 10);
  // Google's all-day end is exclusive: show the last day the event covers.
  const lastDay = bare ? shiftDate(event.endAt, -1) : event.endAt.slice(0, 10);
  return {
    title: event.title,
    date,
    startTime: event.startAt.slice(11, 16) || "00:00",
    endDate: bare && lastDay < date ? date : lastDay,
    endTime: event.endAt.slice(11, 16) || "00:00",
    allDay: bare ? true : Boolean(event.allDay),
    shape: bare ? "bare" : startOffset || endOffset ? "offset" : "local",
    startOffset,
    endOffset,
    assignedMemberId: event.assignedMemberId ?? "",
    location: event.location ?? "",
    description: event.description ?? "",
  };
}

// Mounted with key={eventId} so every event starts from fresh state.
// Edit / delete dialog for a standalone calendar event, opened from any view.
// Loads the full row (the unified feed only carries title/date/member), PATCHes
// on save, and soft-deletes via DELETE after an inline confirm step.
export function EventDialog({
  eventId,
  members,
  onClose,
  onChanged,
}: {
  eventId: string | null;
  members: CalendarMember[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    fetch(`/api/calendar-events/${eventId}`)
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (json.data) setDraft(toDraft(json.data as CalendarEvent));
        else setLoadFailed(true);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  function update(patch: Partial<Draft>) {
    setDraft((d) => (d ? { ...d, ...patch } : d));
  }

  function changeDate(date: string) {
    // Keep a same-day event same-day when its date moves.
    setDraft((d) => (d ? { ...d, date, endDate: d.endDate === d.date ? date : d.endDate } : d));
  }

  const startAt = draft ? `${draft.date}T${draft.allDay ? "00:00" : draft.startTime}:00` : "";
  const endAt = draft ? `${draft.endDate}T${draft.allDay ? "23:59" : draft.endTime}:00` : "";
  // What gets stored: keep Google's shape when the event stays in the same mode.
  const payloadStart =
    draft?.shape === "bare" && draft.allDay
      ? draft.date
      : draft?.shape === "offset" && !draft.allDay
        ? `${startAt}${draft.startOffset}`
        : startAt;
  const payloadEnd =
    draft?.shape === "bare" && draft.allDay
      ? shiftDate(draft.endDate, 1)
      : draft?.shape === "offset" && !draft.allDay
        ? `${endAt}${draft.endOffset}`
        : endAt;
  const invalid =
    !draft || !draft.title.trim() || !draft.date || !draft.endDate || !payloadStart || !payloadEnd || endAt < startAt;

  async function save() {
    if (!draft || invalid || !eventId) return;
    setSaving(true);
    const res = await fetch(`/api/calendar-events/${eventId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: draft.title.trim(),
        startAt: payloadStart,
        endAt: payloadEnd,
        allDay: draft.allDay ? 1 : 0,
        assignedMemberId: draft.assignedMemberId || null,
        // The shared schema takes optional strings (not null); "" clears the field.
        location: draft.location,
        description: draft.description,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to save event", variant: "destructive" });
      return;
    }
    onClose();
    onChanged();
  }

  async function remove() {
    if (!eventId) return;
    setSaving(true);
    const res = await fetch(`/api/calendar-events/${eventId}`, { method: "DELETE" });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to delete event", variant: "destructive" });
      return;
    }
    onClose();
    onChanged();
  }

  return (
    <Dialog open={eventId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit event</DialogTitle>
        </DialogHeader>
        {loadFailed && <p className="text-sm text-destructive">Couldn&apos;t load this event.</p>}
        {!draft && !loadFailed && <p className="text-sm text-muted-foreground">Loading...</p>}
        {draft && !confirmingDelete && (
          <div className="space-y-3">
            <label className="block text-sm">
              Title
              <Input value={draft.title} onChange={(e) => update({ title: e.target.value })} />
            </label>
            <label className="flex min-h-(--touch-target) items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.allDay}
                onChange={(e) => update({ allDay: e.target.checked })}
              />
              All day
            </label>
            <div className="flex flex-wrap gap-3">
              <label className="block text-sm">
                Date
                <Input type="date" value={draft.date} onChange={(e) => changeDate(e.target.value)} />
              </label>
              {draft.shape === "bare" && draft.allDay && (
                <label className="block text-sm">
                  Last day
                  <Input type="date" min={draft.date} value={draft.endDate} onChange={(e) => update({ endDate: e.target.value })} />
                </label>
              )}
              {!draft.allDay && (
                <>
                  <label className="block text-sm">
                    Start time
                    <Input type="time" value={draft.startTime} onChange={(e) => update({ startTime: e.target.value })} />
                  </label>
                  <label className="block text-sm">
                    End time
                    <Input type="time" value={draft.endTime} onChange={(e) => update({ endTime: e.target.value })} />
                  </label>
                </>
              )}
            </div>
            {endAt < startAt && <p className="text-xs text-destructive">The event can&apos;t end before it starts.</p>}
            <label className="block text-sm">
              For
              <select
                value={draft.assignedMemberId}
                onChange={(e) => update({ assignedMemberId: e.target.value })}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="">Anyone / family</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              Location
              <Input value={draft.location} onChange={(e) => update({ location: e.target.value })} />
            </label>
            <label className="block text-sm">
              Notes
              <textarea
                value={draft.description}
                onChange={(e) => update({ description: e.target.value })}
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}
        {draft && confirmingDelete && (
          <p className="text-sm">
            Delete &ldquo;{draft.title}&rdquo;? This removes it from the calendar for everyone.
          </p>
        )}
        <DialogFooter>
          {draft && !confirmingDelete && (
            <>
              <Button variant="destructive" className="sm:mr-auto" onClick={() => setConfirmingDelete(true)} disabled={saving}>
                Delete
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={save} disabled={saving || invalid}>
                {saving ? "Saving..." : "Save"}
              </Button>
            </>
          )}
          {draft && confirmingDelete && (
            <>
              <Button variant="ghost" onClick={() => setConfirmingDelete(false)} disabled={saving}>
                Keep event
              </Button>
              <Button variant="destructive" onClick={remove} disabled={saving}>
                {saving ? "Deleting..." : "Confirm delete"}
              </Button>
            </>
          )}
          {!draft && (
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
