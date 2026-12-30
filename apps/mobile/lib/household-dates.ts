import { useEffect, useState } from "react";
import { currentWeekStart, todayInZone } from "@home-cms/shared";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { cacheTimeZone, getCachedTimeZone } from "@/lib/cache/local-cache";

interface HouseholdDates {
  /** Today's date (YYYY-MM-DD) at home. */
  today: string;
  /** Monday (YYYY-MM-DD) of the current week at home. */
  weekStart: string;
}

/** Without a zone, for example offline before the first answer, the dates follow the device. */
function datesIn(timeZone: string | null): HouseholdDates {
  const now = new Date();
  return {
    today: todayInZone(now, timeZone ?? undefined),
    weekStart: currentWeekStart(now, timeZone ?? undefined),
  };
}

/** The household's time zone from the server, else the last one it gave. */
export async function loadTimeZone(): Promise<string | null> {
  try {
    const { data } = await apiClient.get("/household");
    if (data) {
      await cacheTimeZone(data.timeZone);
      return data.timeZone;
    }
  } catch (e) {
    if (!(e instanceof ApiOfflineError)) throw e;
  }
  return getCachedTimeZone();
}

/** Today and this week in the household's time zone, for use in an event handler. */
export async function getHouseholdDates(): Promise<HouseholdDates> {
  return datesIn(await loadTimeZone());
}

/**
 * Today and this week in the household's time zone. Null until the zone is known, so a screen doesn't load the
 * wrong week first. Starts from the last known zone, so an offline screen doesn't wait for the request to fail.
 */
export function useHouseholdDates(): HouseholdDates | null {
  const [zone, setZone] = useState<{ timeZone: string | null } | null>(null);

  useEffect(() => {
    let current = true;
    (async () => {
      const cached = await getCachedTimeZone();
      if (current && cached) setZone({ timeZone: cached });
      const timeZone = await loadTimeZone();
      if (current) setZone({ timeZone });
    })();
    return () => {
      current = false;
    };
  }, []);

  return zone && datesIn(zone.timeZone);
}
