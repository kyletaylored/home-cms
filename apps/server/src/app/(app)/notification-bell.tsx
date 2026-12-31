"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  linkHref: string | null;
  readAt: string | null;
  createdAt: string | null;
}

const POLL_INTERVAL_MS = 45_000;

/** In both of the app's top bars, of which one shows. In the green one, `data-on-strong` around it gives it that bar's colours. */
export function NotificationBell({ canChoose }: { canChoose: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  function refresh() {
    if (!containerRef.current?.offsetParent) return; // the one in the other top bar
    fetch("/api/notifications")
      .then((res) => res.json())
      .then((json) => setItems(json.data ?? []))
      .catch(() => {});
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = items.filter((item) => !item.readAt).length;

  async function handleSelect(item: NotificationItem) {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, readAt: new Date().toISOString() } : i)));
    fetch(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: "POST" }).catch(() => {});
    setOpen(false);
    if (item.linkHref) router.push(item.linkHref);
  }

  async function handleMarkAllRead() {
    setItems((prev) => prev.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() })));
    await fetch("/api/notifications/read-all", { method: "POST" }).catch(() => {});
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-10 w-10 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring in-data-on-strong:text-primary-strong-foreground in-data-on-strong:focus-visible:ring-primary-strong-foreground"
      >
        {/* The dot sits on the icon, not the button, which grows on touch screens. */}
        <span className="relative">
          <Bell className="h-5 w-5" aria-hidden />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-destructive in-data-on-strong:h-2 in-data-on-strong:w-2 in-data-on-strong:bg-primary-strong-foreground in-data-on-strong:ring-2 in-data-on-strong:ring-primary-strong" aria-hidden />
          )}
        </span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-md border border-border bg-card text-card-foreground shadow-sm max-md:fixed max-md:inset-x-2 max-md:top-14 max-md:w-auto">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <p className="text-sm font-medium">Notifications</p>
            {unreadCount > 0 && (
              <button type="button" onClick={handleMarkAllRead} className="min-h-(--touch-target) text-xs text-primary underline-offset-2 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">You&apos;re all caught up</p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="flex min-h-(--touch-target) w-full flex-col items-start justify-center gap-0.5 border-b border-border px-3 py-2.5 text-left last:border-b-0 transition-colors hover:bg-secondary"
                >
                  <span className="flex w-full items-center gap-2">
                    {!item.readAt && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />}
                    <span className={item.readAt ? "text-sm text-muted-foreground" : "text-sm font-medium"}>
                      {item.title}
                    </span>
                  </span>
                  {item.body && <span className="pl-3.5 text-xs text-muted-foreground">{item.body}</span>}
                </button>
              ))
            )}
          </div>
          {canChoose && (
            <div className="border-t border-border px-3">
              <Link
                href="/profile#notifications"
                onClick={() => setOpen(false)}
                className="flex min-h-(--touch-target) items-center py-2 text-xs text-primary-text underline-offset-2 hover:underline"
              >
                Choose what you get
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
