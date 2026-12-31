/** Calendar date (YYYY-MM-DD) of `now` as seen in `timeZone` (default: process-local zone). */
export function todayInZone(now: Date = new Date(), timeZone?: string): string {
  try {
    // Assemble from parts: a locale's short-date pattern isn't guaranteed to be YYYY-MM-DD across ICU builds.
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  } catch (e) {
    if (timeZone === undefined) throw e;
    // Invalid IANA name in settings: fall back to the process-local zone.
    return todayInZone(now, undefined);
  }
}

/** Monday (YYYY-MM-DD) of the week containing `now` in `timeZone` (default: process-local zone). */
export function currentWeekStart(now: Date = new Date(), timeZone?: string): string {
  const today = new Date(`${todayInZone(now, timeZone)}T00:00:00Z`);
  const day = today.getUTCDay(); // 0=Sun..6=Sat
  today.setUTCDate(today.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return today.toISOString().slice(0, 10);
}

/** The Monday that starts a date's week, and the date's place in it (0 = Monday), as the meal plan stores them. */
export function weekAndDay(date: string): { weekStart: string; dayOfWeek: number } {
  const day = new Date(`${date}T00:00:00Z`);
  const dayOfWeek = (day.getUTCDay() + 6) % 7;
  day.setUTCDate(day.getUTCDate() - dayOfWeek);
  return { weekStart: day.toISOString().slice(0, 10), dayOfWeek };
}

/** An event's times, on the household's clock: an hour from `time`, or the whole day without one. */
export function eventTimes(date: string, time: string): { startAt: string; endAt: string; allDay?: number } {
  if (!time) return { startAt: `${date}T00:00:00`, endAt: `${date}T23:59:00`, allDay: 1 };
  const startAt = `${date}T${time}:00`;
  return { startAt, endAt: new Date(Date.parse(`${startAt}Z`) + 3_600_000).toISOString().slice(0, 19) };
}
