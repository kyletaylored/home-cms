"use client";

import { MemberDot } from "@/components/member-dot";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, MoreHorizontal, Plus, ScanText, MapPin, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useIsPairedScreen } from "@/components/screen-mode";
import { useToast } from "@/components/ui/use-toast";
import type { UnifiedCalendarItem, DigitizedEvent } from "@home-cms/shared";
import { addDays } from "@/lib/calendar/dateRange";
import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { CalendarSyncBanner } from "./calendar-sync-banner";
import { EventDialog } from "./event-dialog";
import { ViewSwitcher } from "./view-switcher";
import { DayView } from "./views/day-view";
import { WeekView } from "./views/week-view";
import { MonthView } from "./views/month-view";
import { AgendaView } from "./views/agenda-view";
import { DEFAULT_FILTERS, type CalendarFilters, type CalendarMember, type CalendarViewKind } from "./types";

function mondayOnOrBefore(date: string): string {
  const isoWeekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -isoWeekday);
}

// The fetch range for each view kind — day/week/month bound the visible
// grid exactly; agenda uses a 14-day rolling look-ahead since it has no
// fixed grid shape of its own.
function rangeForView(view: CalendarViewKind, anchorDate: string): { start: string; end: string } {
  if (view === "day") return { start: anchorDate, end: anchorDate };
  if (view === "week") {
    const weekStart = mondayOnOrBefore(anchorDate);
    return { start: weekStart, end: addDays(weekStart, 6) };
  }
  if (view === "month") {
    const anchor = new Date(`${anchorDate}T00:00:00Z`);
    const firstOfMonth = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1));
    const firstIso = firstOfMonth.toISOString().slice(0, 10);
    const firstWeekday = (firstOfMonth.getUTCDay() + 6) % 7;
    const gridStart = addDays(firstIso, -firstWeekday);
    return { start: gridStart, end: addDays(gridStart, 41) };
  }
  return { start: anchorDate, end: addDays(anchorDate, 13) }; // agenda
}

function formatRange(start: string, end: string): string {
  const fmt = (d: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const sameMonth = sameYear && start.slice(5, 7) === end.slice(5, 7);
  const year = end.slice(0, 4);
  // Intl renders { day, year } without a month as "2026 (day: 20)", so the same-month end is built by hand.
  if (sameMonth) return `${fmt(start, { month: "short", day: "numeric" })} – ${Number(end.slice(8, 10))}, ${year}`;
  const endLabel = fmt(end, { month: "short", day: "numeric", year: "numeric" });
  const startLabel = fmt(start, sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  return `${startLabel} – ${endLabel}`;
}

const EMPTY_DRAFT = { title: "", date: "", time: "18:00", assignedMemberId: "" };

export function CalendarShell({
  initialView,
  initialDate,
  initialItems,
  members,
  hasExplicitViewParam,
  today,
  canExport,
  canRetrySync = false,
  ownsCalendarSync = false,
}: {
  initialView: CalendarViewKind;
  initialDate: string;
  /** Today's date in the household timezone, from the server (so the highlight and Today button agree with it). */
  today: string;
  initialItems: UnifiedCalendarItem[];
  members: CalendarMember[];
  hasExplicitViewParam: boolean;
  /** family_manager or above, computed server-side; the export route enforces it too. */
  canExport: boolean;
  canRetrySync?: boolean;
  /** Sync runs on one person's Google account, and only they can reconnect it. */
  ownsCalendarSync?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  // A kitchen screen shows the calendar but can't change it, and has no saved view of its own.
  const isScreen = useIsPairedScreen();

  const [view, setView] = useState<CalendarViewKind>(initialView);
  const [anchorDate, setAnchorDate] = useState(initialDate);
  const [filters, setFilters] = useState<CalendarFilters>(DEFAULT_FILTERS);
  const [items, setItems] = useState<UnifiedCalendarItem[]>(initialItems);
  const [loading, setLoading] = useState(false);

  // A page left open is fetched again now and then (KeepFresh). Take the new items if they are for the range on
  // screen, and if the screen was showing today, move with it when the day changes.
  const [seen, setSeen] = useState({ items: initialItems, today });
  if (initialItems !== seen.items || today !== seen.today) {
    setSeen({ items: initialItems, today });
    if (initialView === view && initialDate === anchorDate) setItems(initialItems);
    if (today !== seen.today && anchorDate === seen.today) setAnchorDate(today);
  }

  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [digitizing, setDigitizing] = useState(false);
  const [digitizeText, setDigitizeText] = useState("");
  const [digitizeImage, setDigitizeImage] = useState<{ base64: string; mimeType: string } | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState<DigitizedEvent | null>(null);

  const { start, end } = useMemo(() => rangeForView(view, anchorDate), [view, anchorDate]);

  // Keep the URL in sync so the view/date survives a refresh or a shared
  // link — page.tsx reads these same params for the initial SSR fetch.
  useEffect(() => {
    router.replace(`/calendar?view=${view}&date=${anchorDate}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, anchorDate]);

  const isFirstRender = useRef(true);
  useEffect(() => {
    // The very first render already has the server-fetched items for this
    // exact range (page.tsx fetched the same start/end) — skip the
    // redundant client fetch on mount.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/calendar/unified?start=${start}&end=${end}`)
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled) setItems(json.data ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  // Load the signed-in member's saved view/filter preference once, then
  // apply it — unless the URL already named an explicit view (a shared
  // link or back-navigation should win over a stale saved default).
  const preferenceLoaded = useRef(false);
  useEffect(() => {
    if (isScreen) return;
    fetch("/api/calendar/view-preference")
      .then((res) => res.json())
      .then((json) => {
        const pref = json.data;
        if (!pref) return;
        setFilters({
          events: pref.filterEvents,
          meals: pref.filterMeals,
          tasks: pref.filterTasks,
          chores: pref.filterChores,
        });
        if (!hasExplicitViewParam) setView(pref.defaultView);
      })
      .finally(() => {
        preferenceLoaded.current = true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist view/filter changes back, debounced — skipped until the
  // initial load above has resolved so it never immediately overwrites
  // what it just loaded.
  useEffect(() => {
    if (!preferenceLoaded.current) return;
    const timeout = setTimeout(() => {
      fetch("/api/calendar/view-preference", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultView: view,
          filterEvents: filters.events,
          filterMeals: filters.meals,
          filterTasks: filters.tasks,
          filterChores: filters.chores,
        }),
      });
    }, 500);
    return () => clearTimeout(timeout);
  }, [view, filters]);

  const visibleItems = items.filter((item) => filters[`${item.kind}s` as keyof CalendarFilters]);

  function refreshItems() {
    fetch(`/api/calendar/unified?start=${start}&end=${end}`)
      .then((res) => res.json())
      .then((json) => setItems(json.data ?? []));
  }

  function goToday() {
    setAnchorDate(today);
  }

  function step(direction: 1 | -1) {
    if (view === "day") return setAnchorDate((d) => addDays(d, direction));
    if (view === "week") return setAnchorDate((d) => addDays(d, direction * 7));
    if (view === "agenda") return setAnchorDate((d) => addDays(d, direction * 14));
    // month
    const anchor = new Date(`${anchorDate}T00:00:00Z`);
    const next = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + direction, 1));
    setAnchorDate(next.toISOString().slice(0, 10));
  }

  function openAdd(date: string) {
    setDraft({ ...EMPTY_DRAFT, date });
    setAdding(true);
  }

  async function createEvent() {
    if (!draft.title.trim() || !draft.date) return;
    setSaving(true);
    const startAt = `${draft.date}T${draft.time}:00`;
    const [h, m] = draft.time.split(":").map(Number);
    const endDate = new Date(`${draft.date}T00:00:00`);
    endDate.setHours(h + 1, m);
    const res = await fetch("/api/calendar-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: draft.title,
        startAt,
        endAt: endDate.toISOString().slice(0, 19),
        assignedMemberId: draft.assignedMemberId || null,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to create event", variant: "destructive" });
      return;
    }
    setAdding(false);
    refreshItems();
  }

  function openDigitize() {
    setDigitizeText("");
    setDigitizeImage(null);
    setExtracted(null);
    setDigitizing(true);
  }

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1] ?? "";
      setDigitizeImage({ base64, mimeType: file.type || "image/jpeg" });
    };
    reader.readAsDataURL(file);
  }

  async function extractEvent() {
    setExtracting(true);
    const res = await fetch("/api/ai/digitize-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: digitizeText || undefined,
        imageBase64: digitizeImage?.base64,
        imageMimeType: digitizeImage?.mimeType,
      }),
    });
    setExtracting(false);
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.error) {
      toast({ title: json?.error?.message ?? "Couldn't extract an event", variant: "destructive" });
      return;
    }
    setExtracted(json.data.event);
  }

  async function confirmDigitized() {
    if (!extracted) return;
    setSaving(true);
    const res = await fetch("/api/calendar-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(extracted),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to create event", variant: "destructive" });
      return;
    }
    setDigitizing(false);
    refreshItems();
  }

  const rangeLabel =
    view === "day"
      ? new Date(`${anchorDate}T00:00:00Z`).toLocaleDateString("en-US", {
          weekday: "long",
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        })
      : view === "month"
        ? new Date(`${anchorDate}T00:00:00Z`).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })
        : formatRange(start, end);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => step(-1)}
            className="flex h-12 w-12 shrink-0 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Previous"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            className="flex h-12 w-12 shrink-0 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Next"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <Button variant="outline" size="lg" onClick={goToday}>
            Today
          </Button>
          <h2 className="w-full text-xl font-bold sm:ml-2 sm:w-auto">{rangeLabel}</h2>
        </div>
        {!isScreen && (
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-12 w-12" aria-label="More calendar actions">
                  <MoreHorizontal className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={openDigitize}>
                  <ScanText className="h-4 w-4" aria-hidden />
                  Digitize a flyer/email
                </DropdownMenuItem>
                {canExport && (
                  <DropdownMenuItem asChild>
                    <a href="/api/calendar-events/export" download>
                      <Download className="h-4 w-4" aria-hidden />
                      Export .ics
                    </a>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="lg" onClick={() => openAdd(anchorDate)}>
              <Plus />
              Add event
            </Button>
          </div>
        )}
      </div>

      {!isScreen && <CalendarSyncBanner canRetry={canRetrySync} canReconnect={ownsCalendarSync} />}

      <ViewSwitcher view={view} onViewChange={setView} filters={filters} onFiltersChange={setFilters} />

      <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {view === "day" && (
          <DayView date={anchorDate} items={visibleItems} members={members} today={today} onAddEvent={isScreen ? undefined : openAdd} onSelectEvent={isScreen ? undefined : setEditingEventId} />
        )}
        {view === "week" && (
          <WeekView weekStart={start} items={visibleItems} members={members} today={today} onAddEvent={isScreen ? undefined : openAdd} onSelectEvent={isScreen ? undefined : setEditingEventId} />
        )}
        {view === "month" && (
          <MonthView
            anchorDate={anchorDate}
            items={visibleItems}
            members={members}
            today={today}
            onSelectEvent={isScreen ? undefined : setEditingEventId}
            onSelectDate={(date) => {
              setAnchorDate(date);
              setView("day");
            }}
          />
        )}
        {view === "agenda" && (
          <AgendaView
            days={Array.from({ length: 14 }, (_, i) => addDays(start, i))}
            items={visibleItems}
            members={members}
            today={today}
            onAddEvent={isScreen ? undefined : openAdd}
            onSelectEvent={isScreen ? undefined : setEditingEventId}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-card px-4 py-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <MemberDot color={null} />
          Meal
        </span>
        {members.map((member) => (
          <span key={member.id} className="flex items-center gap-2">
            <MemberDot color={member.avatarColor ?? DEFAULT_MEMBER_COLOR} />
            {member.name}
          </span>
        ))}
        <span className="flex items-center gap-2">
          <MemberDot color={null} />
          Unassigned
        </span>
      </div>

      <EventDialog
        key={editingEventId ?? "none"}
        eventId={editingEventId}
        members={members}
        onClose={() => setEditingEventId(null)}
        onChanged={refreshItems}
      />

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add event</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Title
              <Input value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
            </label>
            <div className="flex gap-3">
              <label className="block text-sm">
                Date
                <Input type="date" value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} />
              </label>
              <label className="block text-sm">
                Time
                <Input type="time" value={draft.time} onChange={(e) => setDraft((d) => ({ ...d, time: e.target.value }))} />
              </label>
            </div>
            <label className="block text-sm">
              For
              <select
                value={draft.assignedMemberId}
                onChange={(e) => setDraft((d) => ({ ...d, assignedMemberId: e.target.value }))}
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
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={createEvent} disabled={saving || !draft.title.trim()}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={digitizing} onOpenChange={setDigitizing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Digitize a flyer or email</DialogTitle>
          </DialogHeader>
          {!extracted ? (
            <div className="space-y-3">
              <textarea
                placeholder="Paste the text of a school flyer, forwarded email, or note..."
                value={digitizeText}
                onChange={(e) => setDigitizeText(e.target.value)}
                rows={4}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              />
              <label className="block text-sm">
                Or upload a photo
                <input type="file" accept="image/*" onChange={handleImageSelect} className="block min-h-(--touch-target) w-full text-sm" />
              </label>
              {digitizeImage && <p className="text-xs text-muted-foreground">Image attached.</p>}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">Review before saving:</p>
              <label className="block text-sm">
                Title
                <Input
                  value={extracted.title}
                  onChange={(e) => setExtracted((ev) => (ev ? { ...ev, title: e.target.value } : ev))}
                />
              </label>
              <div className="flex gap-3">
                <label className="block text-sm">
                  Starts
                  <Input
                    type="datetime-local"
                    value={extracted.startAt.slice(0, 16)}
                    onChange={(e) =>
                      setExtracted((ev) => (ev ? { ...ev, startAt: `${e.target.value}:00` } : ev))
                    }
                  />
                </label>
                <label className="block text-sm">
                  Ends
                  <Input
                    type="datetime-local"
                    value={extracted.endAt.slice(0, 16)}
                    onChange={(e) => setExtracted((ev) => (ev ? { ...ev, endAt: `${e.target.value}:00` } : ev))}
                  />
                </label>
              </div>
              {extracted.location && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" /> {extracted.location}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDigitizing(false)}>
              Cancel
            </Button>
            {!extracted ? (
              <Button
                onClick={extractEvent}
                disabled={extracting || (!digitizeText.trim() && !digitizeImage)}
              >
                {extracting ? "Extracting..." : "Extract event"}
              </Button>
            ) : (
              <Button onClick={confirmDigitized} disabled={saving}>
                {saving ? "Creating..." : "Create event"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
