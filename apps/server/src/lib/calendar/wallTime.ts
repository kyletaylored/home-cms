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

/** The other way round: a wall-clock time in a time zone as a UTC instant. */
export function toInstant(value: string, timeZone: string): string {
  if (OFFSET_RE.test(value.slice(10))) return new Date(value).toISOString();
  const wanted = Date.parse(`${value}Z`);
  let instant = wanted;
  // The second pass settles times close to a change of the clocks.
  for (let pass = 0; pass < 2; pass++) {
    instant += wanted - Date.parse(`${toWallTime(new Date(instant).toISOString(), timeZone)}Z`);
  }
  return new Date(instant).toISOString();
}
