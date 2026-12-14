// Minimal RFC 5545 (iCalendar) generator - just enough for a week of dinner
// VEVENTs, for households that don't want to link Google Calendar. No
// external dependency; the format is simple enough to hand-roll correctly
// as long as TEXT values are escaped and lines are folded.

export function escapeText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

// iCalendar requires CRLF line endings and folds lines longer than 75
// OCTETS (UTF-8 bytes, not characters) by inserting "\r\n " before the
// continuation - without this, some calendar apps (notably older Outlook
// versions) silently truncate long SUMMARY/DESCRIPTION values. Never splits a
// code point; continuation lines hold at most 74 octets plus the leading space.
export function foldLine(line: string): string {
  if (Buffer.byteLength(line, "utf8") <= 75) return line;
  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const bytes = Buffer.byteLength(ch, "utf8");
    if (currentBytes + bytes > limit) {
      chunks.push(current);
      current = "";
      currentBytes = 0;
      limit = 74;
    }
    current += ch;
    currentBytes += bytes;
  }
  chunks.push(current);
  return chunks.join("\r\n ");
}

const HAS_OFFSET_RE = /(Z|[+-]\d{2}:?\d{2})$/;

// Values with an explicit offset (or Z) become UTC DATE-TIMEs ("...Z"). Offset-less
// values are household wall-clock times and are written as floating time (no Z, no
// TZID), which calendar apps show at the same wall-clock time wherever they are.
function toIcsDateTime(iso: string): string {
  if (HAS_OFFSET_RE.test(iso.slice(10))) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    }
  }
  const floating = iso.replace(/[-:]/g, "").replace(/\.\d+$/, "");
  return floating.length === 8 ? `${floating}T000000` : floating.slice(0, 15);
}

export interface IcsEvent {
  uid: string;
  summary: string;
  description?: string;
  // ISO datetimes. With a UTC offset or "Z" (Google-synced, meal-plan) they are
  // converted to UTC; offset-less values ("YYYY-MM-DDTHH:MM:SS", events created in
  // the app) are floating household wall-clock time. All-day events may use a bare
  // "YYYY-MM-DD" end, which is already exclusive (Google's shape).
  start: string;
  end: string;
  location?: string;
  // All-day events are written as DATE values (DTEND is exclusive, per RFC 5545).
  allDay?: boolean;
}

function toIcsDate(iso: string): string {
  return iso.slice(0, 10).replace(/-/g, "");
}

function nextDay(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Bare-date ends are already exclusive; datetime ends (T23:59 inclusive) get +1 day. Also used for Google pushes.
export function allDayExclusiveEnd(start: string, end: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(end)) return end > start.slice(0, 10) ? end : nextDay(start);
  return nextDay(end >= start ? end : start);
}

export function buildIcs(calendarName: string, events: IcsEvent[]): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Home CMS//Home CMS Export//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
  ];

  for (const event of events) {
    const startLine = event.allDay
      ? `DTSTART;VALUE=DATE:${toIcsDate(event.start)}`
      : `DTSTART:${toIcsDateTime(event.start)}`;
    const endLine = event.allDay
      ? `DTEND;VALUE=DATE:${toIcsDate(allDayExclusiveEnd(event.start, event.end))}`
      : `DTEND:${toIcsDateTime(event.end)}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${toIcsDateTime(new Date().toISOString())}`,
      startLine,
      endLine,
      `SUMMARY:${escapeText(event.summary)}`,
    );
    if (event.location) {
      lines.push(`LOCATION:${escapeText(event.location)}`);
    }
    if (event.description) {
      lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return lines.map(foldLine).join("\r\n") + "\r\n";
}
