import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import type { FamilyMember, Poll } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import { loadTimeZone } from "@/lib/household-dates";

interface Loaded {
  polls: Poll[];
  members: FamilyMember[];
  /** The signed-in person's own family member. */
  ownId: string | null;
  /** May start, end and delete polls. */
  manager: boolean;
  /** The household's, for end times. */
  timeZone: string | undefined;
}

/** The longest a timer can wait, about 24 days. */
const MAX_TIMEOUT_MS = 2 ** 31 - 2000;

/**
 * The polls and who is looking at them, loaded again each time the screen or the app opens and when a poll reaches its
 * end. Nothing is loaded while `enabled` is false.
 */
export function usePolls(enabled = true) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // An answer that a newer load has overtaken would put the old state back.
  const latest = useRef(0);
  const load = useCallback(async () => {
    if (!enabled) return;
    const current = ++latest.current;
    const [polls, members, me, timeZone] = await Promise.all([
      apiClient.get("/polls").catch(() => null),
      apiClient.get("/family-members").catch(() => null),
      apiClient.get("/auth/me").catch(() => null),
      loadTimeZone().catch(() => null),
    ]);
    if (current !== latest.current) return;
    if (!polls?.data || !members?.data || !me?.data) {
      setError("The polls couldn't be loaded. Try again later.");
      setFailures((count) => count + 1);
      return;
    }
    const { id, role } = me.data;
    setError(null);
    setLoaded({
      polls: polls.data,
      members: members.data,
      ownId: members.data.find((member) => member.userId === id)?.id ?? null,
      manager: role === "admin" || role === "family_manager",
      timeZone: timeZone ?? undefined,
    });
  }, [enabled]);

  useFocusEffect(
    useCallback(() => {
      load();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") load();
      });
      return () => subscription.remove();
    }, [load]),
  );

  const ends = (loaded?.polls ?? []).flatMap((poll) => (poll.open && poll.closesAt ? [Date.parse(poll.closesAt)] : []));
  const nextEnd = ends.length > 0 ? Math.min(...ends) : null;
  useEffect(() => {
    if (nextEnd === null) return;
    const wait = nextEnd - Date.now();
    // Already past, but still open here: this device's clock is ahead or the last load failed. Don't ask non-stop.
    const timer = setTimeout(load, wait > 0 ? Math.min(wait + 1000, MAX_TIMEOUT_MS) : 30_000);
    return () => clearTimeout(timer);
  }, [nextEnd, load, loaded, failures]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  /** Shows a poll as the server gave it back after a vote, then loads: another one may have ended meanwhile. */
  const replace = useCallback(
    (poll: Poll) => {
      setLoaded((state) => state && { ...state, polls: state.polls.map((p) => (p.id === poll.id ? poll : p)) });
      load();
    },
    [load],
  );

  return { loaded, error, refreshing, load, refresh, replace };
}
