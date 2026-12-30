import { z } from "zod";

/** Minutes without a touch before the photos start, as Settings offers them. 0 turns the idle screen off. */
export const IDLE_DELAYS = [0, 2, 5, 10, 30] as const;

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 21:30");

/** What a kitchen screen does when nobody touches it. Saved as JSON in the `idle_screen` setting. */
export const IdleScreenSettingsSchema = z.object({
  delayMinutes: z.number().int().min(0).max(120),
  /** Household time. Between these a dim clock shows and no photos. Null: photos day and night. */
  night: z.object({ from: Time, to: Time }).nullable(),
});
export type IdleScreenSettings = z.infer<typeof IdleScreenSettingsSchema>;

export const DEFAULT_IDLE_SCREEN: IdleScreenSettings = { delayMinutes: 5, night: null };

export function parseIdleScreen(value: string | null | undefined): IdleScreenSettings {
  try {
    const parsed = IdleScreenSettingsSchema.safeParse(JSON.parse(value || "null"));
    return parsed.success ? parsed.data : DEFAULT_IDLE_SCREEN;
  } catch {
    return DEFAULT_IDLE_SCREEN;
  }
}

/** `time` is 24-hour, like "06:05". The night may run past midnight. The same time twice is no night at all. */
export function isNight(time: string, night: IdleScreenSettings["night"]): boolean {
  if (!night) return false;
  return night.from <= night.to ? time >= night.from && time < night.to : time >= night.from || time < night.to;
}
