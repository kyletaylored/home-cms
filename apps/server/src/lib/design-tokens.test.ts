import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BREAKPOINTS,
  DEFAULT_THEME,
  ELEVATION,
  FOCUS_RING,
  ICON_SIZE,
  MEMBER_COLORS,
  RADIUS,
  SEMANTIC,
  THEME,
  TOUCH_TARGET,
  Z_INDEX,
  contrastRatio,
  type ThemeMode,
} from "@home-cms/shared";
import { CSS_VAR_TO_ROLE, themeVars } from "@/lib/theme-css";

// globals.css holds the theme as CSS variables (shadcn's names); THEME in @home-cms/shared is the source
// of truth that mobile also reads. This keeps the two from drifting. See DESIGN.md.
const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");

function cssVars(selector: ":root" | ".dark"): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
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
      for (const [label, fg, bg] of pairs) expect(contrastRatio(fg, bg), label).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("dots are as bright in globals.css as in a theme", () => {
    for (const [mode, selector] of [["light", ":root"], ["dark", ".dark"]] as const) {
      expect(cssVars(selector)["member-dot-brightness"]).toBe(themeVars(DEFAULT_THEME, mode)["--member-dot-brightness"]);
    }
  });

  it("the radii match RADIUS", () => {
    const vars = cssVars(":root");
    expect(vars.radius).toBe(`${RADIUS.card / 16}rem`);
    expect(vars["radius-control"]).toBe(`${RADIUS.control}px`);
    expect(vars["radius-tag"]).toBe(`${RADIUS.tag}px`);
  });

  it("every member colour carries white initials at 4.5:1", () => {
    for (const color of MEMBER_COLORS) {
      expect(contrastRatio("#ffffff", color), `${color} vs #ffffff`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio("#fdfaf4", color), `${color} vs #fdfaf4`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("interaction and layout tokens", () => {
  const ui = (file: string) => readFileSync(join(__dirname, "..", "components", "ui", file), "utf8");
  const ring = `focus-visible:ring-${FOCUS_RING.width}`;
  const offset = `focus-visible:ring-offset-${FOCUS_RING.offset}`;

  it("every focusable primitive uses the FOCUS_RING token", () => {
    for (const file of ["button.tsx", "input.tsx", "textarea.tsx", "select.tsx", "checkbox.tsx", "switch.tsx", "slider.tsx", "tabs.tsx"]) {
      const src = ui(file);
      expect(src, `${file} ring`).toContain(ring);
      expect(src, `${file} offset`).toContain(offset);
      expect(src, `${file} thin ring`).not.toMatch(/focus(-visible)?:ring-1\b/);
    }
  });

  it("Z_INDEX matches the z-* classes the overlays use", () => {
    // Whole class only, so z-500 would not pass for z-50.
    const overlay = new RegExp(`(^|[\\s"'])z-${Z_INDEX.overlay}(?=[\\s"'])`);
    expect(ui("dialog.tsx")).toMatch(overlay);
    expect(ui("select.tsx")).toMatch(overlay);
    expect(ui("sheet.tsx")).toMatch(overlay);
    expect(ui("toast.tsx")).toContain(`z-[${Z_INDEX.toast}]`);
    const scale = Object.values(Z_INDEX);
    expect([...scale].sort((a, b) => a - b)).toEqual(scale);
  });

  it("BREAKPOINTS are the Tailwind defaults", () => {
    expect(BREAKPOINTS).toEqual({ sm: 640, md: 768, lg: 1024, xl: 1280 });
  });

  it("semantic roles map onto existing theme roles", () => {
    for (const role of Object.values(SEMANTIC)) {
      expect(role.text in THEME.light).toBe(true);
      if (role.fill) expect(role.fill in THEME.light).toBe(true);
    }
    expect(SEMANTIC.warning.text).toBe("foreground");
    expect(SEMANTIC.info.text).toBe("foreground");
  });

  it("icon sizes ascend and flat surfaces carry no shadow", () => {
    expect(ICON_SIZE.inline).toBeLessThan(ICON_SIZE.nav);
    expect(ICON_SIZE.nav).toBeLessThan(ICON_SIZE.touch);
    expect(ELEVATION.flat.shadow).toBe("none");
  });

  it("globals.css sizes touch targets from TOUCH_TARGET", () => {
    const values = [...css.matchAll(/--touch-target:\s*([^;]+);/g)].map((m) => m[1]);
    expect(values).toEqual(["auto", `${TOUCH_TARGET.default / 16}rem`, `${TOUCH_TARGET.kiosk / 16}rem`]);
  });

  it("globals.css turns animation off under prefers-reduced-motion", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation/);
  });
});
