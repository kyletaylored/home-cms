const OFFSET_RE = /(?:Z|[+-]\d{2}:?\d{2})$/;

/**
 * Google gives times with an offset, and the app keeps the household's wall-clock time without one
 * ("2026-07-15T16:00:00"). All-day dates and times that have no offset pass through.
 */
export function toWallTime(value: string, timeZone: string): string {
  if (!OFFSET_RE.test(value.slice(10))) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  // sv-SE writes "2026-07-15 16:00:00".
  return new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "medium" })
    .format(date)
    .replace(" ", "T");
}

/** `updated_at` as an ISO string: SQLite's own default is "2026-07-15 16:00:00", which doesn't compare with one. */
export function toIsoUtc(value: string | null): string {
  if (!value) return "";
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(" ", "T")}Z` : value;
}
