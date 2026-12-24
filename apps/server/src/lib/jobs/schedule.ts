import type { JobSchedule } from "@home-cms/shared";
import { isValidTimeZone } from "@/lib/timezone";

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export interface ZonedParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  weekday: number; // 0=Sun..6=Sat
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
}

export function resolveTimeZone(timeZone?: string | null): string {
  if (timeZone && isValidTimeZone(timeZone)) return timeZone;
  return "UTC";
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const tz = resolveTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const rawHour = Number(get("hour"));
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday: WEEKDAY_MAP[get("weekday")] ?? 0,
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(get("minute")),
    second: Number(get("second")),
  };
}

// Offset (in ms) such that `utcMs + offsetMs` equals the wall-clock time as UTC.
function getOffsetMs(utcMs: number, timeZone: string): number {
  const p = getZonedParts(new Date(utcMs), timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
  // Drop sub-second millis from utcMs so the difference is an exact whole-minute offset.
  const roundedUtc = Math.floor(utcMs / 1000) * 1000;
  return asUtc - roundedUtc;
}

const DAY_MS = 24 * 60 * 60_000;

/**
 * Converts a local wall-clock date/time in `timeZone` to a UTC Date.
 * Probes offsets before, at, and after the target to handle every time zone
 * (including UTC+0 and positive-offset zones like Europe/London, Europe/Berlin,
 * and Australia/Sydney): on a fall-back overlap it picks the earliest valid
 * occurrence; on a spring-forward gap it advances just past the gap.
 */
export function zonedWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const tz = resolveTimeZone(timeZone);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const offsets = new Set([
    getOffsetMs(utcGuess - DAY_MS, tz),
    getOffsetMs(utcGuess, tz),
    getOffsetMs(utcGuess + DAY_MS, tz),
  ]);

  const candidates: number[] = [];
  const matches: number[] = [];
  for (const offset of offsets) {
    const candidate = utcGuess - offset;
    candidates.push(candidate);
    const check = getZonedParts(new Date(candidate), tz);
    if (
      check.year === year &&
      check.month === month &&
      check.day === day &&
      check.hour === hour &&
      check.minute === minute
    ) {
      matches.push(candidate);
    }
  }

  if (matches.length > 0) {
    // Fall-back overlap (or normal exact match): pick the earliest occurrence.
    return new Date(Math.min(...matches));
  }
  // Spring-forward gap: the requested local time did not exist; run just after the gap.
  return new Date(Math.max(...candidates));
}

function addCalendarDays(year: number, month: number, day: number, delta: number) {
  const d = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

/** Returns the next scheduled run time strictly after `from`, evaluated in `timeZone`. */
export function computeNextRun(schedule: JobSchedule, from: Date, timeZone: string): Date {
  const tz = resolveTimeZone(timeZone);

  if (schedule.kind === "interval") {
    return new Date(from.getTime() + schedule.everyMinutes * 60_000);
  }

  const nowParts = getZonedParts(from, tz);

  if (schedule.kind === "daily") {
    const todayRun = zonedWallClockToUtc(
      nowParts.year,
      nowParts.month,
      nowParts.day,
      schedule.hour,
      schedule.minute,
      tz,
    );
    if (todayRun.getTime() > from.getTime()) return todayRun;
    const tomorrow = addCalendarDays(nowParts.year, nowParts.month, nowParts.day, 1);
    return zonedWallClockToUtc(tomorrow.year, tomorrow.month, tomorrow.day, schedule.hour, schedule.minute, tz);
  }

  // weekly
  const daysAhead = (schedule.dayOfWeek - nowParts.weekday + 7) % 7;
  const candidateDate = addCalendarDays(nowParts.year, nowParts.month, nowParts.day, daysAhead);
  const candidate = zonedWallClockToUtc(
    candidateDate.year,
    candidateDate.month,
    candidateDate.day,
    schedule.hour,
    schedule.minute,
    tz,
  );
  if (candidate.getTime() > from.getTime()) return candidate;
  const nextWeek = addCalendarDays(candidateDate.year, candidateDate.month, candidateDate.day, 7);
  return zonedWallClockToUtc(nextWeek.year, nextWeek.month, nextWeek.day, schedule.hour, schedule.minute, tz);
}

/**
 * True when a job has run previously and at least one scheduled run fell at or
 * before `now` since `lastStartedAt`. Returning a boolean ensures a server that
 * was offline across multiple slots catches up exactly once on restart.
 */
export function isRunMissed(
  schedule: JobSchedule,
  lastStartedAt: Date | null,
  now: Date,
  timeZone: string,
): boolean {
  if (!lastStartedAt) return false;
  return computeNextRun(schedule, lastStartedAt, timeZone).getTime() <= now.getTime();
}

function formatClockTime(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const displayMinute = String(minute).padStart(2, "0");
  return `${displayHour}:${displayMinute} ${period}`;
}

/** Human-readable schedule summary in sentence case (no trailing period). */
export function formatSchedule(schedule: JobSchedule): string {
  if (schedule.kind === "interval") {
    return schedule.everyMinutes === 1 ? "Every minute" : `Every ${schedule.everyMinutes} minutes`;
  }
  const time = formatClockTime(schedule.hour, schedule.minute);
  if (schedule.kind === "daily") {
    return `Daily at ${time}`;
  }
  const weekday = WEEKDAY_NAMES[schedule.dayOfWeek] ?? "Sunday";
  return `Weekly on ${weekday} at ${time}`;
}
