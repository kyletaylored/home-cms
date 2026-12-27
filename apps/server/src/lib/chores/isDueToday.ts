import type { ChoreAssignment } from "@/lib/db/schema";

// ISO weekday convention used everywhere else in this app (0=Mon..6=Sun,
// same as mealPlanEntries.dayOfWeek) — JS's getUTCDay() is 0=Sun..6=Sat, so it
// needs remapping. Takes a calendar date (YYYY-MM-DD), so the server's own time
// zone can't shift the day.
export function isoDayOfWeek(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** `today` is a calendar date (YYYY-MM-DD) in the household time zone: see householdToday(). */
export function isDueToday(
  assignment: Pick<ChoreAssignment, "recurrence" | "recurrenceDays">,
  today: string,
): boolean {
  if (assignment.recurrence === "daily") return true;
  if (assignment.recurrence === "once") return true; // "once" chores show until their first-ever completion, handled by the caller
  if (assignment.recurrence === "weekly") {
    const days: number[] = assignment.recurrenceDays ? JSON.parse(assignment.recurrenceDays) : [];
    return days.includes(isoDayOfWeek(today));
  }
  return false;
}
