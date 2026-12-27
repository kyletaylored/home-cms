import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, mealPlans, mealPlanEntries, recipes } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";
import { isValidTimeZone } from "@/lib/timezone";
import { homeCmsId } from "@/lib/calendar/eventContent";
import { newGoogleEventId, ownMark } from "@/lib/calendar/googleCalendarApi";
import { getGoogleOAuthCredentials } from "@/lib/auth/google-oauth-settings";
import { aggregateShoppingList } from "@/lib/shopping/aggregate";

export async function getAccessTokenForUser(userId: string): Promise<string> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user?.googleRefreshToken) {
    throw new Error("CALENDAR_ERROR: Google account not linked");
  }

  const credentials = await getGoogleOAuthCredentials();
  if (!credentials) {
    throw new Error("CALENDAR_ERROR: Google OAuth is not configured");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      refresh_token: user.googleRefreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!response.ok) {
    // Google's error code says whether reconnecting helps: `invalid_grant` yes, `invalid_client` or an outage no.
    const body = await response.json().catch(() => null);
    const code = typeof body?.error === "string" && /^[a-z_]{1,40}$/.test(body.error) ? ` ${body.error}` : "";
    throw new Error(`CALENDAR_ERROR: Failed to refresh Google access token (${response.status}${code})`);
  }

  const json = await response.json();
  return json.access_token as string;
}

/** Household wall-clock times, without an offset. Send them to Google with the household's time zone. */
export function computeEventTimes(
  weekStart: string,
  dayOfWeek: number,
  mealTime: string,
  durationMinutes: number,
): { start: string; end: string } {
  const startDate = new Date(`${weekStart}T00:00:00Z`);
  startDate.setUTCDate(startDate.getUTCDate() + dayOfWeek);
  const [hours, minutes] = mealTime.split(":").map(Number);
  startDate.setUTCHours(hours, minutes, 0, 0);

  const endDate = new Date(startDate.getTime() + Math.max(durationMinutes, 30) * 60_000);

  const wallTime = (date: Date) => date.toISOString().slice(0, 19);
  return { start: wallTime(startDate), end: wallTime(endDate) };
}

export async function syncWeekToCalendar(
  weekStart: string,
  userId: string,
): Promise<{ synced: number; failed: number }> {
  const accessToken = await getAccessTokenForUser(userId);

  const [calendarId, mealTime, reminderMinsRaw, householdZone] = await Promise.all([
    getSetting(SETTING_KEYS.GCAL_CALENDAR_ID),
    getSetting(SETTING_KEYS.GCAL_MEAL_TIME),
    getSetting(SETTING_KEYS.GCAL_PREP_REMINDER_MINS),
    getSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE),
  ]);
  const timeZone = householdZone && isValidTimeZone(householdZone) ? householdZone : "UTC";
  const reminderMins = Number(reminderMinsRaw ?? "30");

  const plan = await db.query.mealPlans.findFirst({ where: eq(mealPlans.weekStart, weekStart) });
  if (!plan) return { synced: 0, failed: 0 };

  const entries = await db
    .select()
    .from(mealPlanEntries)
    .where(and(eq(mealPlanEntries.planId, plan.id), eq(mealPlanEntries.mealSlot, "dinner")));

  const shoppingList = await aggregateShoppingList(weekStart);
  const needToBuyList = shoppingList.needToBuy.map((item) => `- ${item.name} (${item.quantity})`).join("\n");

  let synced = 0;
  let failed = 0;

  for (const entry of entries) {
    try {
      // Leftovers/freeform entries have no recipe — they're picked up by the
      // unified calendar's materialize step instead, not this recipe-specific
      // push path.
      if (!entry.recipeId) continue;
      const recipe = await db.query.recipes.findFirst({ where: eq(recipes.id, entry.recipeId) });
      if (!recipe) throw new Error("Recipe not found");

      const { start, end } = computeEventTimes(
        weekStart,
        entry.dayOfWeek,
        mealTime ?? "18:30",
        (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0),
      );

      const eventBody = {
        summary: recipe.name,
        description: `Complexity: ${recipe.complexity ?? "?"}/5 · Prep: ${recipe.prepMinutes ?? 0}min · Cook: ${recipe.cookMinutes ?? 0}min\n\nIngredients to buy:\n${needToBuyList}`,
        start: { dateTime: start, timeZone },
        end: { dateTime: end, timeZone },
        reminders: {
          useDefault: false,
          overrides: [{ method: "popup", minutes: reminderMins }],
        },
        // Two-way sync recognises the event by this, and doesn't add the meal a second time.
        ...ownMark(
          homeCmsId({ sourceType: "meal_plan_entry", sourceId: entry.id }),
          entry.gcalEventId ?? newGoogleEventId(),
        ),
      };

      const url = entry.gcalEventId
        ? `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${entry.gcalEventId}`
        : `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`;

      const response = await fetch(url, {
        method: entry.gcalEventId ? "PATCH" : "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventBody),
      });

      if (!response.ok) throw new Error("Google Calendar API request failed");

      const json = await response.json();
      if (!entry.gcalEventId) {
        await db
          .update(mealPlanEntries)
          .set({ gcalEventId: json.id })
          .where(eq(mealPlanEntries.id, entry.id));
      }

      synced++;
    } catch {
      failed++;
    }
  }

  return { synced, failed };
}

export async function deleteCalendarEvent(gcalEventId: string, userId: string): Promise<void> {
  try {
    const accessToken = await getAccessTokenForUser(userId);
    const calendarId = (await getSetting(SETTING_KEYS.GCAL_CALENDAR_ID)) ?? "primary";
    await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${gcalEventId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  } catch {
    // Ignore errors per spec — best-effort cleanup.
  }
}

export async function listWritableCalendars(
  userId: string,
): Promise<Array<{ id: string; summary: string; primary: boolean }>> {
  const accessToken = await getAccessTokenForUser(userId);
  const response = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error("CALENDAR_ERROR: Failed to list calendars");

  const json = await response.json();
  return (json.items ?? [])
    .filter((item: { accessRole?: string }) => item.accessRole === "owner" || item.accessRole === "writer")
    .map((item: { id: string; summary: string; primary?: boolean }) => ({
      id: item.id,
      summary: item.summary,
      primary: item.primary ?? false,
    }));
}
