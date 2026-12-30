import { DEFAULT_THEME, MEMBER_COLORS, NEUTRAL_ITEM_COLOR } from "@home-cms/shared";
import { themeVariables } from "../theme-provider";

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
// A theme colour is a variable, and NativeWind drops a class that asks for an opacity of one.
const THEME_OPACITY_RE = /\b(?:bg|text|border)-(?:background|foreground|card|popover|input|primary|secondary|muted|destructive|border|scrim)(?:-[a-z]+)?\/\d/;
const FIXED_THEME_RE = /\bTHEME\.(?:light|dark)\b/;
const SLOP_CLASS_RE = /\b(?:font-bold|font-extrabold|font-black|rounded-xl|rounded-2xl|rounded-t-xl|rounded-t-2xl|border-[lrtb]-4|transition-all)\b/;

describe("mobile design tokens", () => {
  it("tailwind.config.js only uses variables that the theme sets, and the shared member colours", () => {
    const { colors, borderRadius } = require(path.join(MOBILE_ROOT, "tailwind.config.js")).theme.extend;
    const { member, neutral, ...themed } = colors;
    expect(neutral.item).toBe(NEUTRAL_ITEM_COLOR);
    expect(member).toEqual(Object.fromEntries(MEMBER_COLORS.map((color, index) => [String(index + 1), color])));

    const values = [themed, borderRadius].flatMap((group) => Object.values(group).flatMap((v) => (typeof v === "string" ? v : Object.values(v as object))));
    const variables = themeVariables(DEFAULT_THEME, "light");
    expect(values.filter((value) => !(/^var\((--[\w-]+)\)$/.exec(value)?.[1]! in variables))).toEqual([]);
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
        if (THEME_OPACITY_RE.test(line)) {
          violations.push(`${relative}:${lineNo} uses an opacity on a theme colour: ${line.trim()}`);
        }
        if (FIXED_THEME_RE.test(line)) {
          violations.push(`${relative}:${lineNo} uses a fixed theme colour instead of useTheme(): ${line.trim()}`);
        }
        if (SLOP_CLASS_RE.test(line)) {
          violations.push(`${relative}:${lineNo} uses disallowed weight/radius/bar/transition class: ${line.trim()}`);
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
