"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isNight, type IdleScreen as IdleScreenData, type IdleScreenSettings } from "@home-cms/shared";
import { QUIET_IN_PROGRESS_MS, serverIsUp } from "@/components/keep-fresh";
import { toWallTime } from "@/lib/calendar/wallTime";
import { nothingInProgress } from "@/lib/use-reliable-refresh";
import { cn } from "@/lib/utils";

const CHECK_EVERY_MS = 5_000;
/** Someone cooking from a recipe reads more than they touch. */
const QUIET_ON_RECIPE_MS = 30 * 60_000;
export const PHOTO_SHOWN_MS = 20_000;
/** How often an open slideshow asks for new photos and the next event. */
export const RELOAD_EVERY_MS = 10 * 60_000;

/** "Today, 4:00 PM", "Tomorrow" or "Friday, 9:00 AM". `startAt` and `today` are in household time. */
export function eventTime({ startAt, allDay }: { startAt: string; allDay: boolean }, today: string, hour12: boolean): string {
  // Household times carry no zone, so they are read and written as if they were UTC.
  const date = new Date(allDay ? `${startAt.slice(0, 10)}T00:00:00Z` : `${startAt}Z`);
  const days = Math.round((Date.parse(startAt.slice(0, 10)) - Date.parse(today)) / 86_400_000);
  const day =
    days === 0 ? "Today" : days === 1 ? "Tomorrow" : date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  if (allDay) return day;
  return `${day}, ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12, timeZone: "UTC" })}`;
}

function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** Whether the picture can be shown. It is in the browser's cache after that. */
function canLoad(photo: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = photo;
  });
}

const address = (id: string) => `/api/photos/${id}/image`;

/** The photo after `id`, round to the first one. Null when there is no other. */
export function photoAfter(ids: string[], id: string | null): string | null {
  const next = ids[(id === null ? 0 : ids.indexOf(id) + 1) % ids.length];
  return next === undefined || next === id ? null : next;
}

/** The full-screen picture: a photo with the clock and the next event, or only a dim clock at night. */
export function IdleScreenView({
  photo,
  previous = null,
  nextEvent,
  night,
  now,
  timeZone,
  hour12,
}: {
  /** Image address. */
  photo: string | null;
  /** The one before, which fades out. */
  previous?: string | null;
  nextEvent: IdleScreenData["nextEvent"];
  night: boolean;
  now: Date;
  timeZone: string;
  hour12: boolean;
}) {
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12, timeZone });
  if (night) {
    return (
      <span className="flex h-full w-full items-center justify-center">
        <span data-testid="night-clock" className="text-8xl tabular-nums text-muted-foreground opacity-50">
          {time}
        </span>
      </span>
    );
  }
  const nowThere = toWallTime(now.toISOString(), timeZone);
  // It may have begun since the server was asked.
  const event = nextEvent && nextEvent.startAt >= (nextEvent.allDay ? nowThere.slice(0, 10) : nowThere) ? nextEvent : null;
  return (
    <>
      {[previous, photo].map(
        (shown) =>
          shown && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={shown}
              src={shown}
              alt=""
              className={cn(
                "absolute inset-0 h-full w-full object-contain transition-opacity duration-1000 motion-reduce:transition-none",
                shown === photo ? "opacity-100 animate-in fade-in-0 motion-reduce:animate-none" : "opacity-0",
              )}
            />
          ),
      )}
      <span className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 bg-background/70 px-8 py-6 text-left">
        <span>
          <span className="block text-6xl font-medium tabular-nums">{time}</span>
          <span className="block text-lg">
            {now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone })}
          </span>
        </span>
        {event && (
          <span className="min-w-0 max-w-md">
            <span className="line-clamp-2 text-lg font-medium">{event.title}</span>
            <span className="block text-lg">{eventTime(event, nowThere.slice(0, 10), hour12)}</span>
          </span>
        )}
      </span>
    </>
  );
}

/**
 * On a kitchen screen that nobody has touched for a while: the family's photos, or a dim clock at night. A tap or key
 * goes Home. Without photos to show, the page stays as it is during the day.
 */
export function IdleScreen({
  settings,
  timeZone,
  hour12,
}: {
  settings: IdleScreenSettings;
  timeZone: string;
  hour12: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<IdleScreenData | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [shown, setShown] = useState<{ photo: string | null; previous: string | null }>({ photo: null, previous: null });
  const open = data !== null;
  const { delayMinutes, night } = settings;
  const [nightFrom, nightTo] = [night?.from, night?.to];
  // A ref, so that nothing but a touch starts the wait again. Null until the page is up.
  const touchedAt = useRef<number | null>(null);

  const isNightAt = useCallback(
    (date: Date) =>
      isNight(
        toWallTime(date.toISOString(), timeZone).slice(11, 16),
        nightFrom && nightTo ? { from: nightFrom, to: nightTo } : null,
      ),
    [nightFrom, nightTo, timeZone], // not `night`: every page refresh brings a new object
  );

  const load = useCallback(async (): Promise<IdleScreenData | null> => {
    const res = await fetch("/api/idle-screen", { signal: AbortSignal.timeout(10_000) }).catch(() => null);
    const json = await res?.json().catch(() => null);
    return res?.ok && json?.data ? json.data : null;
  }, []);

  // Closed: wait for a quiet moment.
  useEffect(() => {
    if (open || delayMinutes === 0) return;
    const delay = delayMinutes * 60_000;
    let starting = false;
    let stopped = false;
    const touched = () => {
      touchedAt.current = Date.now();
    };
    if (touchedAt.current === null) touched();
    const check = async () => {
      // Someone may come back to a dialog or a half-typed text, so that waits longer.
      const wait = Math.max(
        delay,
        nothingInProgress() ? 0 : QUIET_IN_PROGRESS_MS,
        /^\/recipes\/[^/]+$/.test(window.location.pathname) ? QUIET_ON_RECIPE_MS : 0,
      );
      if (starting || document.visibilityState !== "visible" || Date.now() - touchedAt.current! < wait) return;
      starting = true;
      const touchedBefore = touchedAt.current;
      const loaded = await load();
      const ids = shuffled(loaded?.photoIds ?? []);
      const date = new Date();
      let photo: string | null = null;
      // Only opens with a picture that is there. A few tries: one broken file shouldn't matter.
      if (!isNightAt(date)) {
        for (const id of ids.slice(0, 5)) {
          if (await canLoad(address(id))) {
            photo = id;
            break;
          }
        }
      }
      starting = false;
      if (stopped || touchedAt.current !== touchedBefore) return;
      if (!isNightAt(date) && !photo) {
        touched(); // nothing to show: look again after the same wait
        return;
      }
      setNow(date);
      setShown({ photo, previous: null });
      setData({ photoIds: ids, nextEvent: loaded?.nextEvent ?? null });
    };
    const interval = setInterval(() => void check(), CHECK_EVERY_MS);
    const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    for (const event of events) window.addEventListener(event, touched, { capture: true, passive: true });
    return () => {
      stopped = true;
      clearInterval(interval);
      for (const event of events) window.removeEventListener(event, touched, { capture: true });
    };
  }, [open, delayMinutes, isNightAt, load]);

  const close = useCallback(() => {
    touchedAt.current = Date.now();
    setData(null);
    // Without the server, Next would leave the tablet on the browser's own error page.
    if (pathname !== "/dashboard") void serverIsUp().then((up) => up && router.push("/dashboard"));
  }, [router, pathname]);

  // The next photo, once it has loaded. While the server is away the one on screen stays.
  const ids = data?.photoIds;
  useEffect(() => {
    if (!ids) return;
    let stopped = false;
    let tried = shown.photo;
    let trying = false;
    const next = setInterval(async () => {
      if (trying || isNightAt(new Date())) return;
      tried = photoAfter(ids, tried);
      if (tried === null || tried === shown.photo) return;
      const photo = tried;
      trying = true;
      const loaded = await canLoad(address(photo));
      trying = false;
      if (loaded && !stopped) setShown({ photo, previous: shown.photo });
    }, PHOTO_SHOWN_MS);
    return () => {
      stopped = true;
      clearInterval(next);
    };
  }, [ids, shown.photo, isNightAt]);

  // Open: the clock, news from the server, and any key to leave.
  useEffect(() => {
    if (!open) return;
    let stopped = false;
    const clock = setInterval(() => setNow(new Date()), 1_000);
    const reload = setInterval(async () => {
      const loaded = await load();
      if (stopped || !loaded) return; // the server is away for a moment: go on with what is here
      setData((current) => {
        if (!current) return null;
        const wanted = new Set(loaded.photoIds);
        const kept = current.photoIds.filter((id) => wanted.has(id));
        const added = loaded.photoIds.filter((id) => !current.photoIds.includes(id));
        return { photoIds: [...kept, ...shuffled(added)], nextEvent: loaded.nextEvent };
      });
    }, RELOAD_EVERY_MS);
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => {
      stopped = true;
      clearInterval(clock);
      clearInterval(reload);
      window.removeEventListener("keydown", onKey, { capture: true });
    };
  }, [open, load, close]);

  // Nothing left to show: in the morning without photos, or when the last one is hidden.
  const nightNow = open && isNightAt(now);
  const empty = open && !nightNow && data.photoIds.length === 0;
  const off = open && delayMinutes === 0;
  if (empty || off) setData(null);
  if (!open || empty || off) return null;

  return (
    <button
      type="button"
      onClick={close}
      aria-label="Go to Home"
      data-testid="idle-screen"
      // Its own dark colours, whatever the household's theme. Above dialogs, which switch off taps outside themselves.
      className="dark pointer-events-auto fixed inset-0 z-[60] block h-dvh w-screen cursor-none overflow-hidden bg-background text-foreground"
    >
      <IdleScreenView
        photo={shown.photo && address(shown.photo)}
        previous={shown.previous && address(shown.previous)}
        nextEvent={data.nextEvent}
        night={nightNow}
        now={now}
        timeZone={timeZone}
        hour12={hour12}
      />
    </button>
  );
}
