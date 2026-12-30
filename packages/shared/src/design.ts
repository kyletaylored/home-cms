// Design tokens: the single source for Home CMS's look, shared by web (apps/server globals.css,
// checked by design-tokens.test.ts) and mobile (apps/mobile components/theme-provider.tsx, through theme.ts). See DESIGN.md.
// Plain values only, no platform imports (rule 7).

/** Theme colours by role. Warm kitchen neutrals plus one accent, the leaf green. */
export const THEME = {
  light: {
    background: "#f8f5f0",
    foreground: "#1e1a15",
    card: "#fefdfa",
    popover: "#fefdfa",
    primary: "#095c34",
    primaryForeground: "#fdfaf4",
    primaryLight: "#dcf2df",
    primaryText: "#005129",
    secondary: "#efebe4",
    mutedForeground: "#645c53",
    destructive: "#c9302d",
    destructiveForeground: "#fdfaf4",
    border: "rgb(30 26 21 / 0.1)",
    input: "rgb(30 26 21 / 0.16)",
  },
  dark: {
    background: "#151311",
    foreground: "#eee9e1",
    card: "#1b1916",
    popover: "#201e1b",
    primary: "#61b380",
    primaryForeground: "#0a140e",
    primaryLight: "#1d3425",
    primaryText: "#8ecfa4",
    secondary: "#25221f",
    mutedForeground: "#aaa39a",
    destructive: "#ea6a64",
    destructiveForeground: "#170c0b",
    border: "rgb(238 233 225 / 0.09)",
    input: "rgb(238 233 225 / 0.14)",
  },
} as const;
export type ThemeMode = keyof typeof THEME;
export type ThemeRole = keyof (typeof THEME)["light"];

// Family member colours: the only colour in the UI that means "who". Rich enough to feel lively and
// distinct as a small dot or avatar circle, harmonized with warm neutrals and the leaf-green brand,
// and dark enough (>= 4.5:1) for white (#ffffff and #fdfaf4) initials on top. The first entry is
// the default for a new member; every insert path (setup, users API, family-members API, backfill)
// writes it explicitly rather than relying on family_members.avatar_color's older DB default.
export const MEMBER_COLORS = [
  "#1d5bbf", // cobalt (default)
  "#0f766e", // ocean teal
  "#2e7d4f", // emerald
  "#52731a", // olive moss
  "#9a5f08", // ochre
  "#c2410c", // tangerine
  "#b83b2b", // coral
  "#b81d4e", // berry
  "#a2286d", // rosewood
  "#7b3ea8", // mulberry
  "#4b48b5", // iris
  "#475569", // slate
] as const;
/** Plain-language names for MEMBER_COLORS, for accessible labels (same order). */
export const MEMBER_COLOR_NAMES = [
  "Cobalt",
  "Ocean teal",
  "Emerald",
  "Olive moss",
  "Ochre",
  "Tangerine",
  "Coral",
  "Berry",
  "Rosewood",
  "Mulberry",
  "Iris",
  "Slate",
] as const;
export const DEFAULT_MEMBER_COLOR = MEMBER_COLORS[0];
/** Dot colour for meals and unassigned items: colour on the calendar only ever means a person. */
export const NEUTRAL_ITEM_COLOR = "#8a847a";

/** Radius by size, in px. Nested: inner = outer - padding, never below 4. */
export const RADIUS = { tag: 6, control: 10, card: 14 } as const;

/** Spacing steps, in px (4px grid). */
export const SPACING = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const;

/** One easing curve; durations in ms. */
export const MOTION = {
  ease: "cubic-bezier(0.22, 1, 0.36, 1)",
  feedback: 160,
  menu: 200,
  enter: 360,
} as const;

/** Type scale, in px: [size, line height]. Weights are 400 and 500; 600 for page titles only. */
export const TYPE_SCALE = {
  meta: [12, 16],
  secondary: [14, 20],
  body: [15, 22],
  cardTitle: [16, 22],
  pageTitle: [24, 30],
  figure: [30, 32],
} as const;

/** Minimum touch target, in px: 44 everywhere, 56 in kiosk mode. */
export const TOUCH_TARGET = { default: 44, kiosk: 56 } as const;

/** Focus ring on every focusable control: `focus-visible:ring-2 ring-ring ring-offset-2 ring-offset-background`. Widths in px. */
export const FOCUS_RING = { width: 2, offset: 2 } as const;

/**
 * Status roles, mapped onto existing colours (no new hues). Success is the accent, error is
 * destructive. Warning and info use plain foreground text plus an icon, so they never rely on colour.
 */
export const SEMANTIC = {
  success: { text: "primaryText", fill: "primaryLight", icon: "Check" },
  error: { text: "destructive", fill: null, icon: "CircleAlert" },
  warning: { text: "foreground", fill: null, icon: "TriangleAlert" },
  info: { text: "foreground", fill: null, icon: "Info" },
} as const;
export type SemanticRole = keyof typeof SEMANTIC;

/** Stacking scale, matching the z-* classes the app's primitives use today. */
export const Z_INDEX = {
  base: 0,
  /** Sticky bottom tab bar, in-card overlays, in-flow autocomplete lists. */
  sticky: 10,
  /** Menus and popovers that hang off a control (dashboard add menu). */
  dropdown: 20,
  /** Select, dropdown and context menus, popovers, tooltips, notification panel, dialogs and sheets. */
  overlay: 50,
  /** Toasts sit above everything, including open dialogs. */
  toast: 100,
} as const;

/** Only floating layers get a shadow (soft, neutral). Everything else is a hairline border. */
export const ELEVATION = {
  flat: { shadow: "none", surfaces: ["page", "card", "input", "badge", "table"] },
  floating: { shadow: "shadow-sm", surfaces: ["popover", "menu", "select menu", "tooltip"] },
  modal: { shadow: "shadow-lg", surfaces: ["dialog", "sheet", "toast"] },
} as const;

/** Viewport breakpoints in px: the Tailwind defaults the app uses. Page layouts follow the viewport. */
export const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;

/** Lucide icon sizes in px: inline beside text, navigation, standalone touch. */
export const ICON_SIZE = { inline: 16, nav: 20, touch: 24 } as const;
