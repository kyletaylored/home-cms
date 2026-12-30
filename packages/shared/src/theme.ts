// The household's theme: Settings > Appearance on the web. Three small choices (background tone, accent, corners) are
// stored, and every colour the app needs is worked out from them here, so any accent gives text people can read.
// Plain values only, no platform imports (rule 7).
import { z } from "zod";
import { MEMBER_TINT, RADIUS, THEME, type ThemeMode, type ThemeRole } from "./design";

export type ThemeColors = Record<ThemeRole, string>;
type SurfaceColors = Omit<ThemeColors, Extract<ThemeRole, `primary${string}`>>;

export const THEME_SURFACES = ["warm", "neutral", "cool"] as const;
export type ThemeSurface = (typeof THEME_SURFACES)[number];
export const THEME_CORNERS = ["sharp", "soft", "round"] as const;
export type ThemeCorners = (typeof THEME_CORNERS)[number];
/** `auto` follows each device's own light or dark setting. */
export const THEME_MODES = ["light", "dark", "auto"] as const;
export type ThemeModeSetting = (typeof THEME_MODES)[number];

export const ThemeSettingsSchema = z.object({
  surface: z.enum(THEME_SURFACES),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #095c34").toLowerCase(),
  corners: z.enum(THEME_CORNERS),
  mode: z.enum(THEME_MODES),
});
export type ThemeSettings = z.infer<typeof ThemeSettingsSchema>;

export const DEFAULT_THEME: ThemeSettings = { surface: "warm", accent: THEME.light.primary, corners: "soft", mode: "light" };

/** Ready-made combinations. Light or dark is chosen separately, so each works in both. */
export const THEME_PRESETS: readonly (Omit<ThemeSettings, "mode"> & { id: string; name: string })[] = [
  { id: "leaf", name: "Leaf", surface: "warm", accent: DEFAULT_THEME.accent, corners: "soft" },
  { id: "honey", name: "Honey", surface: "warm", accent: "#8a5200", corners: "round" },
  { id: "harbor", name: "Harbor", surface: "cool", accent: "#1f4e8c", corners: "soft" },
  { id: "lagoon", name: "Lagoon", surface: "cool", accent: "#0b6470", corners: "round" },
  { id: "plum", name: "Plum", surface: "neutral", accent: "#7a2f6b", corners: "soft" },
  { id: "graphite", name: "Graphite", surface: "neutral", accent: "#3d3d3d", corners: "sharp" },
];

/** Corner radii in px, by the same three sizes as RADIUS. */
export const THEME_RADIUS: Record<ThemeCorners, Record<keyof typeof RADIUS, number>> = {
  sharp: { tag: 2, control: 4, card: 6 },
  soft: RADIUS,
  round: { tag: 8, control: 14, card: 20 },
};

const SURFACES: Record<ThemeSurface, Record<ThemeMode, SurfaceColors>> = {
  warm: THEME,
  neutral: {
    light: {
      background: "#e0e0df",
      foreground: "#1b1b1a",
      card: "#fdfdfd",
      popover: "#fdfdfd",
      secondary: "#cfcfce",
      mutedForeground: "#444444",
      destructive: "#a81c1a",
      destructiveForeground: "#fdfaf4",
      border: "rgb(27 27 26 / 0.26)",
      input: "#6d6d6d",
    },
    dark: {
      background: "#0b0b0b",
      foreground: "#efefee",
      card: "#242423",
      popover: "#242423",
      secondary: "#373737",
      mutedForeground: "#bbbbbb",
      destructive: "#f5958f",
      destructiveForeground: "#170c0b",
      border: "rgb(239 239 238 / 0.22)",
      input: "#8a8a8a",
    },
  },
  cool: {
    light: {
      background: "#dbe1e6",
      foreground: "#181b1d",
      card: "#fdfefe",
      popover: "#fdfefe",
      secondary: "#c8d0d7",
      mutedForeground: "#3f4549",
      destructive: "#a81c1a",
      destructiveForeground: "#fdfaf4",
      border: "rgb(24 27 29 / 0.26)",
      input: "#686e73",
    },
    dark: {
      background: "#0a0b0c",
      foreground: "#ebeff3",
      card: "#202427",
      popover: "#202427",
      secondary: "#32393d",
      mutedForeground: "#b5bdc2",
      destructive: "#f5958f",
      destructiveForeground: "#170c0b",
      border: "rgb(235 239 243 / 0.22)",
      input: "#838b92",
    },
  },
};

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast between two #rrggbb colours, from 1 to 21. Text needs 4.5. */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

interface Hsl {
  h: number;
  s: number;
  l: number;
}

function toHsl(hex: string): Hsl {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;
  if (d === 0) return { h: 0, s: 0, l };
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
}

function toHex({ h, s, l }: Hsl): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** The colour itself if it reaches `contrast` against all of `others`, or else the nearest darker (or lighter) one that does. */
function readable(color: string, others: string[], towards: "darker" | "lighter", contrast = 4.5): string {
  const hsl = toHsl(color);
  let result = color;
  while (others.some((other) => contrastRatio(result, other) < contrast)) {
    hsl.l += towards === "darker" ? -0.01 : 0.01;
    if (hsl.l <= 0 || hsl.l >= 1) return towards === "darker" ? "#000000" : "#ffffff";
    result = toHex(hsl);
  }
  return result;
}

/** More than text needs, because buttons fade a little (`primary/90`) under the pointer. */
const BUTTON_CONTRAST = 5.7;

/** Every colour for a theme in light or dark. The accent keeps its hue, and gets darker or lighter until text on it can be read. */
export function themeColors({ surface, accent }: Pick<ThemeSettings, "surface" | "accent">, mode: ThemeMode): ThemeColors {
  const base = SURFACES[surface][mode];
  const isDefaultAccent = accent.toLowerCase() === DEFAULT_THEME.accent;
  if (isDefaultAccent && surface === "warm") return THEME[mode]; // tuned by hand
  const { h, s, l } = toHsl(accent);
  if (mode === "light") {
    const primaryForeground = THEME.light.primaryForeground;
    const primary = readable(accent, [primaryForeground, base.background, base.card, base.secondary], "darker", BUTTON_CONTRAST);
    const primaryLight = readable(toHex({ h, s: Math.min(s, 0.45), l: 0.82 }), [base.mutedForeground], "lighter");
    const primaryText = readable(primary, [primaryLight, base.background, base.card, base.secondary], "darker");
    return { ...base, primary, primaryForeground, primaryLight, primaryText, primaryStrong: primary, primaryStrongForeground: primaryForeground };
  }
  const primaryForeground = toHex({ h, s: Math.min(s, 0.35), l: 0.06 });
  const bright = toHex({ h, s: Math.min(s, 0.6), l: Math.max(l, 0.62) });
  const primary = readable(bright, [primaryForeground, base.background, base.card, base.secondary], "lighter", BUTTON_CONTRAST);
  const primaryLight = readable(toHex({ h, s: Math.min(s, 0.35), l: 0.23 }), [base.mutedForeground], "darker");
  const primaryText = readable(toHex({ ...toHsl(primary), l: Math.max(toHsl(primary).l, 0.74) }), [primaryLight, base.secondary], "lighter");
  const primaryStrong = readable(toHex({ h, s: Math.min(s, 0.5), l: 0.3 }), [base.foreground], "darker", BUTTON_CONTRAST);
  return { ...base, primary, primaryForeground, primaryLight, primaryText, primaryStrong, primaryStrongForeground: base.foreground };
}

/** Member colours are made for white text on top, so as a small dot they are too dim on a dark page. */
export const MEMBER_DOT_BRIGHTNESS: Record<ThemeMode, number> = { light: 1, dark: 1.6 };

/** A member's #rrggbb colour for their dot, for the phone app. The web does the same with a CSS filter. */
export function memberDotColor(color: string, mode: ThemeMode): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const brighter = channels(color).map((c) => Math.round(Math.min(1, c * MEMBER_DOT_BRIGHTNESS[mode]) * 255));
  return `#${brighter.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** The fill behind something a member owns: their colour over the card, as `member-fill` does on the web. */
export function memberTint(color: string, card: string, mode: ThemeMode): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return card;
  const [tint, base] = [channels(color), channels(card)];
  const mixed = tint.map((c, i) => Math.round((c * MEMBER_TINT[mode] + base[i]! * (1 - MEMBER_TINT[mode])) * 255));
  return `#${mixed.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** The theme from its stored JSON. Anything missing or unreadable gives the default, so a page always has colours. */
export function parseTheme(value: string | null | undefined): ThemeSettings {
  try {
    const parsed = ThemeSettingsSchema.safeParse(JSON.parse(value || "null"));
    return parsed.success ? parsed.data : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}
