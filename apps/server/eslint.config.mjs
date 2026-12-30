import nextConfig from "eslint-config-next";

// Design-system guards (DESIGN.md): class patterns the design cleanup removed. Each entry is a regex
// (esquery syntax, so no backslash escapes or word boundaries) matched against string literals and template-literal chunks in UI code. Use the token or component
// named in the message instead. The "Don't" specimens on the docs site's design page
// (apps/site/src/components/styleguide/) show these on purpose and are outside this lint.
const SLOP_PATTERNS = [
  ["tracking-wide", "Wide-tracked labels read as template slop. Use sentence case at normal tracking."],
  ["rounded-xl", "Use rounded-lg for cards and panels, so the corners follow the theme."],
  ["transition-all", "Name what transitions: transition-colors or transition-[transform,opacity]."],
  ["border-[ltrb]-(4|[[][2-9]px)", "No coloured edge bars. Fill what a person owns with memberFill(). A card needs no edge."],
  ["font-(extrabold|black)", "Weights are 400, 500, 600 and 700. Bold (700) is for titles, dates and key figures only."],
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

// Error pages show a plain sentence and the digest (components/route-error.tsx), never the error's own text:
// it is Next's long generic message or raw technical detail.
const errorTextRule = {
  selector: "MemberExpression[object.name=/^(error|err|e)$/][property.name=/^(message|stack)$/], MemberExpression[object.property.name='error'][property.name=/^(message|stack)$/]",
  message: "Don't show an error's message or stack on an error page. Use <RouteError>, which shows the error code.",
};

const config = [
  ...nextConfig,
  { files: ["src/**/*.{ts,tsx}"], ignores: ["src/**/*.test.ts", "src/**/*.test.tsx"], rules: { "no-restricted-syntax": slopRule } },
  {
    // Repeats slopRule because a later no-restricted-syntax entry replaces the earlier one.
    files: ["src/app/**/error.tsx", "src/app/global-error.tsx", "src/components/route-error.tsx"],
    rules: { "no-restricted-syntax": [...slopRule, errorTextRule] },
  },
  { ignores: [".next-e2e/**", "playwright-report/**", "test-results/**"] },
];

export default config;
