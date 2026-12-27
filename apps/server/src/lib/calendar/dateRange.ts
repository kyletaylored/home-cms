// Small date-string helpers shared by getUnifiedRange and
// projectChoreOccurrences — dates are always plain ISO "YYYY-MM-DD" strings
// compared/iterated as UTC calendar days, never Date objects, so callers
// never have to worry about local-timezone drift shifting a day boundary.

export function dateOnly(iso: string): string {
  return iso.slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function eachDate(start: string, end: string): string[] {
  const dates: string[] = [];
  let cur = start;
  // Callers keep the range short. This only makes sure it ends: after 9999-12-31 the text stops sorting by date.
  while (cur <= end) {
    dates.push(cur);
    const next = addDays(cur, 1);
    if (next <= cur) break;
    cur = next;
  }
  return dates;
}

// mondayOnOrBefore + a fixed 6-row (42-day) grid, both against UTC calendar
// dates — matches the ISO Mon=0..Sun=6 weekday convention used everywhere
// else in the calendar code (mealPlanEntries.dayOfWeek, recurrenceDays).
// Shared by the calendar's month-view and the dashboard's calendar_month
// widget so both render the exact same grid for a given anchor date.
export function monthGridDates(anchorDate: string): string[] {
  const anchor = new Date(`${anchorDate}T00:00:00Z`);
  const firstOfMonth = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1));
  const firstIso = firstOfMonth.toISOString().slice(0, 10);
  const firstWeekday = (firstOfMonth.getUTCDay() + 6) % 7; // 0=Mon..6=Sun
  const gridStart = addDays(firstIso, -firstWeekday);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}
