import type { Config } from "tailwindcss";
import { RADIUS } from "@home-cms/shared";

export default {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/app/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-dm-sans)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      colors: {
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: "var(--surface)",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
          light: "var(--primary-light)",
          text: "var(--primary-text)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
      },
      borderRadius: {
        // Radius by size: cards/panels 14px, controls 10px, tags and small buttons 6px.
        lg: "var(--radius)", // RADIUS.card, set in globals.css (design-tokens.test.ts checks it)
        md: `${RADIUS.control}px`,
        sm: `${RADIUS.tag}px`,
      },
      animation: {
        "chore-pop": "chorePop 0.18s var(--ease)",
        "float-up": "floatUp 0.6s var(--ease) forwards",
        "pop-in": "popIn 0.2s var(--ease)",
        "fade-slide": "fadeSlide 0.18s var(--ease)",
      },
    },
  },
  // tailwindcss-animate (v3 JS plugin API) replaced by the `tw-animate-css`
  // import in globals.css — see https://github.com/Wombosvideo/tw-animate-css
  plugins: [],
} satisfies Config;
