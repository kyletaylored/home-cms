import { DEFAULT_THEME, THEME_RADIUS, themeColors, type ThemeMode, type ThemeRole, type ThemeSettings } from "@home-cms/shared";

/** The theme's CSS variables in globals.css (shadcn's names), and the design token each one holds. */
export const CSS_VAR_TO_ROLE: Record<string, ThemeRole> = {
  background: "background",
  foreground: "foreground",
  surface: "background",
  card: "card",
  "card-foreground": "foreground",
  popover: "popover",
  "popover-foreground": "foreground",
  primary: "primary",
  "primary-foreground": "primaryForeground",
  "primary-light": "primaryLight",
  "primary-text": "primaryText",
  secondary: "secondary",
  "secondary-foreground": "foreground",
  muted: "secondary",
  "muted-foreground": "mutedForeground",
  accent: "secondary",
  "accent-foreground": "foreground",
  destructive: "destructive",
  "destructive-foreground": "destructiveForeground",
  border: "border",
  input: "input",
  ring: "primary",
};

/** The variables for one theme in light or dark. Set on an element, they restyle everything inside it. */
export function themeVars(theme: ThemeSettings, mode: ThemeMode): Record<`--${string}`, string> {
  const colors = themeColors(theme, mode);
  const radius = THEME_RADIUS[theme.corners];
  return {
    ...Object.fromEntries(Object.entries(CSS_VAR_TO_ROLE).map(([name, role]) => [`--${name}`, colors[role]])),
    "--radius": `${radius.card / 16}rem`,
    "--radius-control": `${radius.control}px`,
    "--radius-tag": `${radius.tag}px`,
    // Member colours are made for white text on top, so as a small dot they are too dim on a dark page.
    "--member-dot-brightness": mode === "dark" ? "1.6" : "1",
  };
}

/** The household's theme as CSS for the page, or null for the default, which globals.css already holds. */
export function themeCss(theme: ThemeSettings): string | null {
  if (JSON.stringify(theme) === JSON.stringify(DEFAULT_THEME)) return null;
  const rule = (mode: ThemeMode) =>
    `:root{color-scheme:${mode};${Object.entries(themeVars(theme, mode)).map(([name, value]) => `${name}:${value}`).join(";")}}`;
  if (theme.mode !== "auto") return rule(theme.mode);
  return `${rule("light")}@media (prefers-color-scheme:dark){${rule("dark")}}`;
}
