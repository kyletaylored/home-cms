// Theme colours and radii are variables that components/theme-provider.tsx sets from the household's theme. An opacity
// such as `bg-primary/50` doesn't work on them. Member colours come straight from the shared design tokens
// (packages/shared/src/design.ts). See DESIGN.md. Requires the shared package to be built
// (`pnpm --filter @home-cms/shared build`), like every other import of @home-cms/shared.
const { MEMBER_COLORS, NEUTRAL_ITEM_COLOR } = require("@home-cms/shared");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: "var(--card)",
        popover: "var(--popover)",
        input: "var(--input)",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primaryForeground)",
          light: "var(--primaryLight)",
          text: "var(--primaryText)",
          strong: "var(--primaryStrong)",
          "strong-foreground": "var(--primaryStrongForeground)",
        },
        secondary: "var(--secondary)",
        muted: { DEFAULT: "var(--secondary)", foreground: "var(--mutedForeground)" },
        destructive: { DEFAULT: "var(--destructive)", foreground: "var(--destructiveForeground)" },
        border: "var(--border)",
        scrim: "var(--scrim)",
        member: Object.fromEntries(MEMBER_COLORS.map((c, i) => [String(i + 1), c])),
        neutral: { item: NEUTRAL_ITEM_COLOR },
      },
      borderRadius: {
        // Radius by size, as in apps/server.
        sm: "var(--radius-tag)",
        md: "var(--radius-control)",
        lg: "var(--radius-card)",
      },
    },
  },
  plugins: [],
};
