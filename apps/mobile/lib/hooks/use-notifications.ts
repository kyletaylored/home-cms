import { create } from "zustand";
import { apiClient } from "@/lib/api/client";
import type { ApiData } from "@/lib/api/contract";

export type NotificationItem = ApiData<"get", "/notifications">[number];

interface NotificationsState {
  /** Null until the first answer. */
  items: NotificationItem[] | null;
  error: string | null;
  load: () => Promise<void>;
  markRead: (id: string) => void;
  markAllRead: () => void;
  /** When the app leaves this household's server. */
  forget: () => void;
}

// Only the newest answer counts. An older one could bring back what was just marked as read, or come from a server the
// app has left.
let latest = 0;
// Reads that the server is still saving. An answer from before they are would show them as unread again.
let saving: Promise<unknown> = Promise.resolve();

/** The signed-in person's notifications, for the bell and the list behind it. */
export const useNotifications = create<NotificationsState>((set, get) => {
  /** Shows the change at once. If the server doesn't take it, the next load puts it back. */
  const setRead = (isRead: (item: NotificationItem) => boolean) => {
    latest++;
    const now = new Date().toISOString();
    set({ items: get().items?.map((item) => (!item.readAt && isRead(item) ? { ...item, readAt: now } : item)) ?? null });
  };
  return {
    items: null,
    error: null,
    load: async () => {
      const thisLoad = ++latest;
      await saving;
      if (thisLoad !== latest) return;
      const res = await apiClient.get("/notifications").catch(() => null);
      if (thisLoad !== latest) return;
      if (res?.data) set({ items: res.data, error: null });
      else set({ error: "The notifications couldn't be loaded. Try again later." });
    },
    markRead: (id) => {
      setRead((item) => item.id === id);
      saving = Promise.all([saving, apiClient.post("/notifications/{id}/read", { path: { id } }).catch(() => {})]);
    },
    markAllRead: () => {
      setRead(() => true);
      saving = Promise.all([saving, apiClient.post("/notifications/read-all").catch(() => {})]);
    },
    forget: () => {
      latest++;
      set({ items: null, error: null });
    },
  };
});
