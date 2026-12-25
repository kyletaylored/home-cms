// Colours, member colours and radii come from the shared design tokens (packages/shared/src/design.ts),
// the same source the web app's theme is checked against. See DESIGN.md. Requires the shared package to
// be built (`pnpm --filter @home-cms/shared build`), like every other import of @home-cms/shared.
const { THEME, MEMBER_COLORS, NEUTRAL_ITEM_COLOR, RADIUS } = require("@home-cms/shared");

const t = THEME.light;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: t.background,
        foreground: t.foreground,
        card: t.card,
        popover: t.popover,
        input: t.input,
        primary: { DEFAULT: t.primary, foreground: t.primaryForeground, light: t.primaryLight, text: t.primaryText },
        secondary: t.secondary,
        muted: { DEFAULT: t.secondary, foreground: t.mutedForeground },
        destructive: { DEFAULT: t.destructive, foreground: t.destructiveForeground },
        border: t.border,
        member: Object.fromEntries(MEMBER_COLORS.map((c, i) => [String(i + 1), c])),
        neutral: { item: NEUTRAL_ITEM_COLOR },
      },
      borderRadius: {
        // Radius by size: tags 6px, controls 10px, cards/panels 14px (matching apps/server).
        sm: `${RADIUS.tag}px`,
        md: `${RADIUS.control}px`,
        lg: `${RADIUS.card}px`,
      },
    },
  },
  plugins: [],
};
