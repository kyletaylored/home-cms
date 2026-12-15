import nextConfig from "eslint-config-next";

// Design-system guards (DESIGN.md): class patterns the design cleanup removed. Each entry is a regex
// (esquery syntax, so no backslash escapes or word boundaries) matched against string literals and template-literal chunks in UI code. Use the token or component
// named in the message instead. The "Don't" specimens on the docs site's design page
// (apps/site/src/components/styleguide/) show these on purpose and are outside this lint.
const SLOP_PATTERNS = [
  ["tracking-wide", "Wide-tracked labels read as template slop. Use sentence case at normal tracking."],
  ["transition-all", "Name what transitions: transition-colors or transition-[transform,opacity]."],
  ["border-[ltrb]-(4|[[][2-9]px)", "No coloured edge bars. Mark a person with <MemberDot>, a card with a hairline border."],
  ["font-(bold|extrabold|black)", "Weights are 400 and 500 (600 for page titles). Hierarchy comes from size and colour."],
  [
    "(bg|text|border|ring|from|to|via|fill|stroke)-(slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]",
    "Use theme tokens (primary, muted-foreground, secondary, destructive, border), not Tailwind palette colours.",
  ],
  ["bg-(gradient|linear|radial)-", "No gradients on surfaces."],
  ["animate-(ping|bounce)", "No looping attention motion."],
  ["hover:scale-", "Hover is a colour or surface change, not a scale."],
  ["#6366f1", "Use DEFAULT_MEMBER_COLOR from @home-cms/shared."],
];

const slopRule = [
  "error",
  ...SLOP_PATTERNS.flatMap(([pattern, message]) => [
    { selector: `Literal[value=/${pattern}/]`, message },
    { selector: `TemplateElement[value.raw=/${pattern}/]`, message },
  ]),
];

const config = [
  ...nextConfig,
  { files: ["src/**/*.{ts,tsx}"], ignores: ["src/**/*.test.ts", "src/**/*.test.tsx"], rules: { "no-restricted-syntax": slopRule } },
  { ignores: [".next-e2e/**", "playwright-report/**", "test-results/**"] },
];

export default config;
