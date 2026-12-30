import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME,
  MEMBER_COLORS,
  THEME,
  THEME_PRESETS,
  THEME_SURFACES,
  contrastRatio,
  memberTint,
  parseTheme,
  themeColors,
  type ThemeSettings,
} from "@home-cms/shared";
import { themeCss } from "./theme-css";

const ACCENTS = [
  ...THEME_PRESETS.map(({ accent }) => accent),
  ...["#000000", "#ffffff", "#808080", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff", "#ff0000", "#fdfaf4", "#7f7f00"],
];

/** `bg-primary/90` over a surface. */
function faded(color: string, surface: string): string {
  const mix = [1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * 0.9 + parseInt(surface.slice(i, i + 2), 16) * 0.1));
  return `#${mix.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

describe("themeColors", () => {
  it("gives readable text for any accent, on every background, in light and dark", () => {
    for (const surface of THEME_SURFACES) {
      for (const mode of ["light", "dark"] as const) {
        for (const accent of ACCENTS) {
          const t = themeColors({ surface, accent }, mode);
          const pairs = {
            "text on the page": [t.foreground, t.background],
            "text on a quiet fill": [t.foreground, t.secondary],
            "muted text on the page": [t.mutedForeground, t.background],
            "muted text on a quiet fill": [t.mutedForeground, t.secondary],
            "muted text on a card": [t.mutedForeground, t.card],
            "button text": [t.primaryForeground, t.primary],
            "button text under the pointer": [t.primaryForeground, faded(t.primary, t.background)],
            "button text under the pointer on a card": [t.primaryForeground, faded(t.primary, t.card)],
            "accent on the page": [t.primary, t.background],
            "accent on a card": [t.primary, t.card],
            "accent text on the selection": [t.primaryText, t.primaryLight],
            "accent text on the page": [t.primaryText, t.background],
            "accent text on a card": [t.primaryText, t.card],
            "delete button text": [t.destructiveForeground, t.destructive],
            "errors on a card": [t.destructive, t.card],
            "text on the rail and on today": [t.primaryStrongForeground, t.primaryStrong],
            "muted text on the selection": [t.mutedForeground, t.primaryLight],
          };
          for (const [label, [a, b]] of Object.entries(pairs)) {
            expect(contrastRatio(a, b), `${label}: ${surface} ${mode} ${accent}`).toBeGreaterThanOrEqual(4.5);
          }
          // The edge of a field or an empty checkbox is all that shows where it is.
          for (const behind of [t.card, t.background]) {
            expect(contrastRatio(t.input, behind), `field edge: ${surface} ${mode}`).toBeGreaterThanOrEqual(3);
          }
          for (const owner of MEMBER_COLORS) {
            expect(contrastRatio(t.foreground, memberTint(owner, t.card, mode)), `text on ${owner}: ${surface} ${mode}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });

  it("keeps the default exactly as designed", () => {
    expect(themeColors(DEFAULT_THEME, "light")).toEqual(THEME.light);
    expect(themeColors(DEFAULT_THEME, "dark")).toEqual(THEME.dark);
  });
});

describe("themeCss", () => {
  const theme: ThemeSettings = { surface: "cool", accent: "#1f4e8c", corners: "round", mode: "light" };

  it("adds nothing for the default", () => {
    expect(themeCss(DEFAULT_THEME)).toBeNull();
    expect(themeCss(parseTheme(null))).toBeNull();
  });

  it("sets one mode, or both when each device decides", () => {
    expect(themeCss(theme)).toMatch(/^:root\{color-scheme:light;.*--primary:#1d4984;.*--radius:1\.25rem/);
    expect(themeCss({ ...theme, mode: "dark" })).toMatch(/^:root\{color-scheme:dark;/);
    expect(themeCss({ ...theme, mode: "auto" })).toMatch(/color-scheme:light.*@media \(prefers-color-scheme:dark\)\{:root\{color-scheme:dark/);
  });

  it("holds nothing React would escape in a <style>", () => {
    expect(themeCss({ ...theme, mode: "auto" })).not.toMatch(/[<>&"']/);
  });
});

describe("parseTheme", () => {
  it.each([null, "", "not json", "{}", '{"surface":"warm","accent":"red;}","corners":"soft","mode":"light"}'])(
    "falls back to the default for %s",
    (value) => expect(parseTheme(value)).toEqual(DEFAULT_THEME),
  );
});
