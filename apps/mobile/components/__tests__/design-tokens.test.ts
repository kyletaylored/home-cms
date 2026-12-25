import { MEMBER_COLORS, NEUTRAL_ITEM_COLOR, RADIUS, THEME } from "@home-cms/shared";

interface DirEntry {
  name: string;
  isDirectory(): boolean;
}

interface FsModule {
  readdirSync(dir: string, options: { withFileTypes: true }): DirEntry[];
  readFileSync(file: string, encoding: "utf8"): string;
}

interface PathModule {
  resolve(...segments: string[]): string;
  join(...segments: string[]): string;
  relative(from: string, to: string): string;
}

declare const __dirname: string;
declare function require(id: "node:fs"): FsModule;
declare function require(id: "node:path"): PathModule;
declare function require(id: string): {
  theme: {
    extend: {
      colors: Record<string, unknown> & { neutral: { item: string } };
      borderRadius: Record<string, string>;
    };
  };
};

const fs = require("node:fs");
const path = require("node:path");

const MOBILE_ROOT = path.resolve(__dirname, "..", "..");

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "__tests__" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const PALETTE_CLASS_RE =
  /\b(?:bg|text|border|ring|fill|stroke)-(?:slate|gray|zinc|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
const NEUTRAL_PALETTE_RE = /\b(?:bg|text|border)-neutral-\d{2,3}\b/;
const LITERAL_SURFACE_RE = /\b(?:bg-white|bg-black|text-black)\b/;
const HEX_COLOR_RE = /#[0-9a-fA-F]{3,8}\b/;
const SLOP_CLASS_RE = /\b(?:font-bold|font-extrabold|font-black|rounded-xl|rounded-2xl|rounded-t-xl|rounded-t-2xl|border-[lrtb]-4|transition-all)\b/;

describe("mobile design tokens", () => {
  it("tailwind.config.js mirrors THEME.light, MEMBER_COLORS, NEUTRAL_ITEM_COLOR, and RADIUS", () => {
    const config = require(path.join(MOBILE_ROOT, "tailwind.config.js"));
    const colors = config.theme.extend.colors;
    const t = THEME.light;

    expect(colors.background).toBe(t.background);
    expect(colors.foreground).toBe(t.foreground);
    expect(colors.card).toBe(t.card);
    expect(colors.popover).toBe(t.popover);
    expect(colors.input).toBe(t.input);
    expect(colors.primary).toEqual({
      DEFAULT: t.primary,
      foreground: t.primaryForeground,
      light: t.primaryLight,
      text: t.primaryText,
    });
    expect(colors.secondary).toBe(t.secondary);
    expect(colors.muted).toEqual({
      DEFAULT: t.secondary,
      foreground: t.mutedForeground,
    });
    expect(colors.destructive).toEqual({
      DEFAULT: t.destructive,
      foreground: t.destructiveForeground,
    });
    expect(colors.border).toBe(t.border);
    expect(colors.neutral.item).toBe(NEUTRAL_ITEM_COLOR);
    expect(colors.member).toEqual(
      Object.fromEntries(MEMBER_COLORS.map((color, index) => [String(index + 1), color])),
    );

    expect(config.theme.extend.borderRadius).toEqual({
      sm: `${RADIUS.tag}px`,
      md: `${RADIUS.control}px`,
      lg: `${RADIUS.card}px`,
    });
  });

  it("screens and components use theme tokens instead of Tailwind palette colours or hardcoded hex values", () => {
    const files = [
      ...collectSourceFiles(path.join(MOBILE_ROOT, "app")),
      ...collectSourceFiles(path.join(MOBILE_ROOT, "components")),
    ];

    const violations: string[] = [];
    for (const file of files) {
      const relative = path.relative(MOBILE_ROOT, file);
      const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, index) => {
        const lineNo = index + 1;
        if (PALETTE_CLASS_RE.test(line) || NEUTRAL_PALETTE_RE.test(line)) {
          violations.push(`${relative}:${lineNo} uses Tailwind palette class: ${line.trim()}`);
        }
        if (LITERAL_SURFACE_RE.test(line)) {
          violations.push(`${relative}:${lineNo} uses literal white/black surface class: ${line.trim()}`);
        }
        if (HEX_COLOR_RE.test(line)) {
          violations.push(`${relative}:${lineNo} uses hardcoded hex colour: ${line.trim()}`);
        }
        if (SLOP_CLASS_RE.test(line)) {
          violations.push(`${relative}:${lineNo} uses disallowed weight/radius/bar/transition class: ${line.trim()}`);
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
