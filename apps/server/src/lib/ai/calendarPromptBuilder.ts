const SYSTEM_INSTRUCTION =
  "You extract a single calendar event's details from a photo or pasted text (a flyer, a forwarded email, a handwritten note). Return ONLY a valid JSON object matching this exact shape: " +
  '{"title": string, "description": string|null, "location": string|null, "startAt": string, "endAt": string, "allDay": boolean}. ' +
  "startAt/endAt must be ISO 8601 datetimes (e.g. 2026-07-15T18:00:00). If no end time is given, assume the event is 1 hour long. " +
  "If only a date is given with no time, set allDay=true and use 00:00:00 for both startAt and endAt's time portion. " +
  "Resolve any relative dates (\"next Tuesday\", \"this Friday\") against the reference date given below. " +
  "No explanation, no markdown fences, no preamble, no trailing text. Your entire response must be parseable by JSON.parse() with no preprocessing.";

/** `today` is a calendar date (YYYY-MM-DD) in the household time zone: see householdToday(). */
export function buildDigitizeEventPrompt(userText: string | undefined, today: string): { system: string; user: string } {
  const user = `Reference date (today): ${today}\n\n${userText?.trim() ? `Text: ${userText.trim()}` : "Extract the event from the attached image."}`;
  return { system: SYSTEM_INSTRUCTION, user };
}
