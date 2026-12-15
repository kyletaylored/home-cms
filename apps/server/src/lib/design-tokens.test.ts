import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MEMBER_COLORS, RADIUS, THEME, type ThemeMode, type ThemeRole } from "@home-cms/shared";

// globals.css holds the theme as CSS variables (shadcn's names); THEME in @home-cms/shared is the source
// of truth that mobile also reads. This keeps the two from drifting. See DESIGN.md.
const CSS_VAR_TO_ROLE: Record<string, ThemeRole> = {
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

const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");

function cssVars(selector: ":root" | ".dark"): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("design tokens", () => {
  for (const [mode, selector] of [
    ["light", ":root"],
    ["dark", ".dark"],
  ] as [ThemeMode, ":root" | ".dark"][]) {
    it(`globals.css ${selector} matches THEME.${mode}`, () => {
      const vars = cssVars(selector);
      for (const [cssVar, role] of Object.entries(CSS_VAR_TO_ROLE)) {
        expect(vars[cssVar], `--${cssVar}`).toBe(THEME[mode][role]);
      }
    });

    it(`THEME.${mode} text roles reach 4.5:1`, () => {
      const t = THEME[mode];
      const pairs: [string, string, string][] = [
        ["foreground on background", t.foreground, t.background],
        ["muted text on background", t.mutedForeground, t.background],
        ["muted text on secondary", t.mutedForeground, t.secondary],
        ["muted text on card", t.mutedForeground, t.card],
        ["primary button text", t.primaryForeground, t.primary],
        ["primary text on primary-light", t.primaryText, t.primaryLight],
        ["destructive button text", t.destructiveForeground, t.destructive],
        ["destructive text on card", t.destructive, t.card],
      ];
      for (const [label, fg, bg] of pairs) expect(contrast(fg, bg), label).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("--radius matches RADIUS.card", () => {
    expect(cssVars(":root").radius).toBe(`${RADIUS.card / 16}rem`);
  });

  it("every member colour carries white initials at 4.5:1", () => {
    for (const color of MEMBER_COLORS) expect(contrast("#ffffff", color), color).toBeGreaterThanOrEqual(4.5);
  });
});
