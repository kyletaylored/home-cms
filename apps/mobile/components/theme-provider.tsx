import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { vars } from "nativewind";
import { DEFAULT_THEME, THEME_RADIUS, themeColors, type ThemeColors, type ThemeMode, type ThemeSettings } from "@home-cms/shared";
import { useThemeSettings } from "@/lib/hooks/use-theme-settings";

interface Theme {
  mode: ThemeMode;
  colors: ThemeColors;
}

/** The shared colours, with `rgb(0 0 0 / 0.1)` written as #rrggbbaa: React Native can't read the first, and draws black. */
function nativeColors(settings: ThemeSettings, mode: ThemeMode): ThemeColors {
  const hex = (value: number) => Math.round(value).toString(16).padStart(2, "0");
  return Object.fromEntries(
    Object.entries(themeColors(settings, mode)).map(([role, color]) => {
      const parts = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(color);
      if (!parts) return [role, color];
      const [r, g, b, alpha] = parts.slice(1).map(Number) as [number, number, number, number];
      return [role, `#${hex(r)}${hex(g)}${hex(b)}${hex(alpha * 255)}`];
    }),
  ) as ThemeColors;
}

const ThemeContext = createContext<Theme>({ mode: "light", colors: nativeColors(DEFAULT_THEME, "light") });

/** The household's colours, for the few props that take a colour instead of a class: icons, placeholders, headers. */
export const useTheme = () => useContext(ThemeContext);

/** The variables that the classes in tailwind.config.js are made of. */
export function themeVariables(settings: ThemeSettings, mode: ThemeMode): Record<`--${string}`, string> {
  const colors = nativeColors(settings, mode);
  return {
    ...Object.fromEntries(Object.entries(colors).map(([role, color]) => [`--${role}`, color])),
    // Behind a sheet or dialog. Dark in both modes, so the page steps back: hex with an alpha at the end.
    "--scrim": mode === "light" ? `${colors.foreground}66` : `${colors.background}b3`,
    ...Object.fromEntries(Object.entries(THEME_RADIUS[settings.corners]).map(([size, px]) => [`--radius-${size}`, `${px}px`])),
  };
}

/** Gives everything inside it the household's theme. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const settings = useThemeSettings((s) => s.settings);
  const device = useColorScheme();
  const mode: ThemeMode = settings.mode === "auto" ? (device === "dark" ? "dark" : "light") : settings.mode;
  const theme = useMemo(() => ({ mode, colors: nativeColors(settings, mode) }), [settings, mode]);
  const variables = useMemo(() => vars(themeVariables(settings, mode)), [settings, mode]);

  return (
    <ThemeContext.Provider value={theme}>
      {/* Over the header, which is dark in both modes. */}
      <StatusBar style="light" />
      <View style={variables} className="flex-1 bg-background">
        {children}
      </View>
    </ThemeContext.Provider>
  );
}
