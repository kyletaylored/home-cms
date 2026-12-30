import { create } from "zustand";
import { DEFAULT_THEME, ThemeSettingsSchema, type ThemeSettings } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import { cacheTheme, getCachedTheme } from "@/lib/cache/local-cache";

interface ThemeSettingsState {
  /** The look an admin picked for the household on the web. */
  settings: ThemeSettings;
  /** Reads the last theme the server gave, so the app opens in it. */
  restore: () => Promise<void>;
  /** Asks the server. Keeps the current theme when it can't be reached. */
  refresh: () => Promise<void>;
  /** Back to the standard look, when the app leaves this household's server. */
  forget: () => Promise<void>;
}

/** An older server gives no theme, and a newer one could give a choice this app doesn't know. */
function readTheme(value: unknown): ThemeSettings {
  const parsed = ThemeSettingsSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_THEME;
}

// Only the newest answer counts: a slow one may come from a server the app has left.
let latest = 0;

export const useThemeSettings = create<ThemeSettingsState>((set, get) => ({
  settings: DEFAULT_THEME,
  restore: async () => {
    const cached = await getCachedTheme();
    if (cached) set({ settings: readTheme(cached) });
  },
  refresh: async () => {
    const thisRefresh = ++latest;
    const res = await apiClient.get("/household").catch(() => null);
    if (!res?.data || thisRefresh !== latest) return;
    const settings = readTheme(res.data.theme);
    // The same theme again would redraw every screen.
    if (JSON.stringify(settings) === JSON.stringify(get().settings)) return;
    set({ settings });
    await cacheTheme(settings);
  },
  forget: async () => {
    latest++;
    set({ settings: DEFAULT_THEME });
    await cacheTheme(null);
  },
}));
