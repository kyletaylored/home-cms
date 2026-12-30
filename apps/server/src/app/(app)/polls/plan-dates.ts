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
