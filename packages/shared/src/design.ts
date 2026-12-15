// Design tokens: the single source for Home CMS's look, shared by web (apps/server globals.css,
// checked by design-tokens.test.ts) and mobile (apps/mobile tailwind.config.js). See DESIGN.md.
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

// Family member colours: the only colour in the UI that means "who". Muted enough to sit beside the
// leaf-green brand on warm neutrals, distinct enough to tell people apart as a small dot, and dark
// enough (>= 4.5:1) for white initials on top. The first entry is the default for a new member;
// every insert path (setup, users API, family-members API, backfill) writes it explicitly rather
// than relying on family_members.avatar_color's older DB default.
export const MEMBER_COLORS = [
  "#4c78a6", // slate blue (default)
  "#2a8277", // teal
  "#538035", // moss
  "#9b6a21", // honey
  "#b95835", // terracotta
  "#c04d5e", // raspberry
  "#a05c9e", // plum
  "#7364b8", // violet
  "#8a6d4b", // walnut
  "#5f6b73", // slate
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
