import {
  Calendar,
  CheckSquare,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  Settings,
  ShoppingCart,
  Star,
  Users,
} from "lucide-react";
import {
  DEFAULT_MEMBER_COLOR,
  MEMBER_COLORS,
  MOTION,
  NEUTRAL_ITEM_COLOR,
  RADIUS,
  SPACING,
  THEME,
  THEME_PRESETS,
  TOUCH_TARGET,
  TYPE_SCALE,
  type ThemeRole,
} from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { MemberDot } from "@/components/member-dot";
import { OverdueTag } from "@/components/overdue-tag";
import { OwnedRow } from "@/components/owned-row";
import { Checkbox } from "@/components/ui/checkbox";
import { initials } from "@/lib/avatar-shared";
import { themeVars } from "@/lib/theme-css";
import { Code, Section, Specimen } from "./specimen";
import { ReplayChore } from "./motion-demo";

const ROLE_META: Record<ThemeRole, { vars: string[]; usage: string }> = {
  background: { vars: ["--background", "--surface"], usage: "The page behind everything, dark enough for a card to stand out without a border." },
  foreground: {
    vars: ["--foreground", "--card-foreground", "--popover-foreground", "--secondary-foreground", "--accent-foreground"],
    usage: "Body text and titles.",
  },
  card: { vars: ["--card"], usage: "Everything that holds content, and every field and outlined button." },
  popover: { vars: ["--popover"], usage: "Menus, selects and tooltips." },
  primary: { vars: ["--primary", "--ring"], usage: "The one accent: main button, focus ring, selected state." },
  primaryForeground: { vars: ["--primary-foreground"], usage: "Text and icons on a primary fill." },
  primaryLight: { vars: ["--primary-light"], usage: "The current selection, and default badges." },
  primaryText: { vars: ["--primary-text"], usage: "Green text on primary-light or on a plain surface." },
  primaryStrong: { vars: ["--primary-strong"], usage: "The two large solid areas: the navigation rail and today." },
  primaryStrongForeground: { vars: ["--primary-strong-foreground"], usage: "Text and icons on primary-strong." },
  secondary: { vars: ["--secondary", "--muted", "--accent"], usage: "Hover, table headers, tracks and icon tiles." },
  mutedForeground: { vars: ["--muted-foreground"], usage: "Meta text, descriptions, inactive icons." },
  destructive: { vars: ["--destructive"], usage: "Delete, real errors and what is late. A fill only on the Overdue tag." },
  destructiveForeground: { vars: ["--destructive-foreground"], usage: "Text on a destructive fill." },
  border: { vars: ["--border"], usage: "Hairlines between rows, and around things nobody owns. Never around a card." },
  input: { vars: ["--input"], usage: "The edge of every control, at 3:1: fields, outlined buttons, empty boxes." },
};

function Chip({ mode, role }: { mode: "light" | "dark"; role: ThemeRole }) {
  const t = THEME[mode];
  return (
    <div className="rounded-md p-2" style={{ backgroundColor: t.background }}>
      <div className="h-8 rounded-sm border" style={{ backgroundColor: t[role], borderColor: t.border }} />
      <p className="mt-1.5 break-all font-mono text-xs" style={{ color: t.mutedForeground }}>
        {mode} {t[role]}
      </p>
    </div>
  );
}

export function ColourSection() {
  return (
    <Section
      id="colour"
      title="Colour"
      description="White cards on a darker page, and one accent, the leaf green unless the household picks another. Every other colour is a family member."
    >
      <div className="divide-y rounded-lg border bg-card">
        {(Object.keys(ROLE_META) as ThemeRole[]).map((role) => (
          <div key={role} className="grid gap-3 p-4 md:grid-cols-[200px_1fr_1fr_1fr] md:items-start">
            <div className="min-w-0">
              <p className="font-mono text-sm">{role}</p>
              <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{ROLE_META[role].vars.join(" ")}</p>
            </div>
            <Chip mode="light" role={role} />
            <Chip mode="dark" role={role} />
            <p className="text-sm text-muted-foreground">{ROLE_META[role].usage}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Source: <Code>packages/shared/src/design.ts</Code> (THEME), mirrored in <Code>app/globals.css</Code> and checked by a test.
      </p>
      <Specimen
        label="Themes"
        isNew
        source="packages/shared/src/theme.ts"
        rule="Picked in Settings > Appearance. A theme is a background tone, an accent and corner sizes; the colours are worked out from them. Use token classes only, and every theme works."
      >
        <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEME_PRESETS.map(({ id, name, ...look }) => (
            <div key={id} className="flex">
              {(["light", "dark"] as const).map((mode) => (
                <div
                  key={mode}
                  style={themeVars({ ...look, mode }, mode)}
                  className="min-w-0 flex-1 space-y-2 border border-border bg-background p-3 text-sm text-foreground"
                >
                  <p>{name}</p>
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <MemberDot color={DEFAULT_MEMBER_COLOR} /> {mode}
                  </p>
                  <span className="inline-flex rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">Save</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Specimen>
    </Section>
  );
}

const NAMES = [
  "Parent",
  "Kid 1",
  "Kid 2",
  "Grandma",
  "Uncle Sam",
  "Sitter",
  "Cousin Pat",
  "Neighbour",
  "Coach",
  "Guest",
  "Aunt Jo",
  "Friend",
];

export function MemberColoursSection() {
  return (
    <Section
      id="member-colours"
      title="Member colours"
      description="The only colour besides the green accent that means anything: it means a person."
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        {MEMBER_COLORS.map((color, i) => (
          <div key={color} className="min-w-0 space-y-1.5">
            <div
              className="flex h-14 items-center justify-center rounded-lg text-base font-medium text-white"
              style={{ backgroundColor: color }}
            >
              {initials(NAMES[i] ?? "Member")}
            </div>
            <p className="font-mono text-xs">{color}</p>
            {color === DEFAULT_MEMBER_COLOR && <p className="text-xs text-muted-foreground">Default for a new member</p>}
          </div>
        ))}
      </div>
      <Specimen
        label="OwnedRow and memberFill"
        isNew
        source="components/owned-row.tsx, components/member-fill.ts"
        rule="Whatever someone owns or has to do is filled with their colour, and always shows their avatar or name too. Text on a fill is foreground. Nobody owns it: plain, with a hairline. Done: no fill."
      >
        <div className="grid gap-2 md:grid-cols-2">
          {MEMBER_COLORS.slice(0, 6).map((avatarColor, i) => (
            <OwnedRow key={avatarColor} owner={{ name: NAMES[i]!, avatarColor }} title="Return library books" meta={NAMES[i]} />
          ))}
          <OwnedRow owner={null} title="Tuna mac and cheese" meta="Dinner" />
          <OwnedRow owner={{ name: "Kid 1", avatarColor: MEMBER_COLORS[4] }} title="Pack for camp" meta="Kid 1" done />
        </div>
      </Specimen>
      <Specimen
        label="A task"
        isNew
        source="components/owned-row.tsx, components/overdue-tag.tsx"
        rule="Avatar, title, when and whose, then a 32px box to tick. Something late says so in words, with the one solid warning fill in the app."
      >
        <div className="space-y-2">
          <OwnedRow
            owner={{ name: "Kid 1", avatarColor: MEMBER_COLORS[4] }}
            title="Return library books"
            meta={
              <>
                <OverdueTag />
                Kid 1
              </>
            }
            trailing={<Checkbox size="lg" aria-label="Mark Return library books as done" />}
          />
          <OwnedRow compact avatar="end" owner={{ name: "Kid 2", avatarColor: MEMBER_COLORS[1] }} leading={<span className="w-20 text-xs">Sat, Jan 2</span>} title="Dentist appointment" />
        </div>
      </Specimen>
      <Specimen
        label="MemberDot"
        isNew
        source="components/member-dot.tsx"
        rule="For places too small for a fill, such as a legend or a filter chip. Meals and unassigned items get the neutral dot, never a colour of their own."
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          {MEMBER_COLORS.slice(0, 3).map((c, i) => (
            <span key={c} className="flex items-center gap-2">
              <MemberDot color={c} /> {NAMES[i]}
            </span>
          ))}
          <span className="flex items-center gap-2">
            <MemberDot color={null} /> Neutral
            <span className="font-mono text-xs text-muted-foreground">{NEUTRAL_ITEM_COLOR}</span>
          </span>
        </div>
      </Specimen>
    </Section>
  );
}

const TYPE_ROWS = [
  { key: "meta", classes: "text-xs", cls: "text-xs", sample: "Mon 14 · Dinner at 6:00 pm" },
  { key: "secondary", classes: "text-sm", cls: "text-sm", sample: "Added by Parent, two days ago" },
  { key: "body", classes: "text-[15px] leading-[22px]", cls: "text-[15px] leading-[22px]", sample: "Roast the chicken until the juices run clear." },
  { key: "rowTitle", classes: "text-[17px] leading-6 font-semibold", cls: "text-[17px] leading-6 font-semibold", sample: "Return library books" },
  { key: "cardTitle", classes: "text-xl font-bold", cls: "text-xl font-bold", sample: "Honey Garlic Chicken Bowls" },
  { key: "pageTitle", classes: "text-[2rem] leading-10 font-bold tracking-tight", cls: "text-[2rem] leading-10 font-bold tracking-tight", sample: "This week's dinners" },
  { key: "dayNumber", classes: "text-[2rem] leading-[2.375rem] font-bold", cls: "text-[2rem] leading-[2.375rem] font-bold tabular-nums", sample: "30" },
  { key: "figure", classes: "text-4xl font-bold", cls: "text-4xl font-bold tabular-nums", sample: "42 points" },
] as const;

export function TypographySection() {
  return (
    <Section
      id="typography"
      title="Typography"
      description="Sentence case everywhere. 400 for text, 500 for labels, 600 for names of things, 700 for titles, dates and figures. A title is never paler than what it heads. No uppercase tracked labels."
    >
      <div className="divide-y rounded-lg border bg-card">
        {TYPE_ROWS.map((row) => {
          const [size, line] = TYPE_SCALE[row.key];
          return (
            <div key={row.key} className="grid gap-2 p-4 md:grid-cols-[220px_1fr] md:items-baseline">
              <div className="min-w-0">
                <p className="font-mono text-xs">{row.key}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {size}/{line}px
                </p>
                <p className="break-words font-mono text-xs text-muted-foreground">{row.classes}</p>
              </div>
              <p className={`min-w-0 break-words ${row.cls}`}>{row.sample}</p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

export function SpacingSection() {
  return (
    <Section id="spacing" title="Spacing" description="A 4px grid. Pick a step; don't invent in-between values.">
      <div className="space-y-2 rounded-lg border bg-card p-4">
        {SPACING.map((px) => (
          <div key={px} className="flex items-center gap-3">
            <span className="w-24 shrink-0 font-mono text-xs">
              {px}px · {px / 4}
            </span>
            <div className="h-3 rounded-sm bg-primary" style={{ width: px }} />
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        The number after the pixels is the Tailwind step, so 16px is <Code>p-4</Code> or <Code>gap-4</Code>. Source: SPACING.
      </p>
    </Section>
  );
}

export function RadiusSection() {
  const rows = [
    { name: "Tag", cls: "rounded-sm", px: RADIUS.tag, use: "Badges and chips" },
    { name: "Control", cls: "rounded-md", px: RADIUS.control, use: "Buttons, inputs, selects" },
    { name: "Card", cls: "rounded-lg", px: RADIUS.card, use: "Cards and panels" },
  ];
  const pad = 8;
  const inner = Math.max(4, RADIUS.card - pad);
  return (
    <Section id="radius" title="Radius" description="Radius follows size: the bigger the box, the rounder the corner.">
      <div className="grid gap-3 sm:grid-cols-3">
        {rows.map((r) => (
          <div key={r.name} className="space-y-2">
            <div className={`flex h-20 items-center justify-center border bg-card ${r.cls}`} style={{ borderRadius: r.px }}>
              <span className="font-mono text-xs">{r.px}px</span>
            </div>
            <p className="text-sm font-medium">{r.name}</p>
            <p className="font-mono text-xs text-muted-foreground">{r.cls}</p>
            <p className="text-sm text-muted-foreground">{r.use}</p>
          </div>
        ))}
      </div>
      <Specimen
        label="Nested radius"
        rule={`Inner radius is outer minus padding, never below 4: a ${RADIUS.card}px card with ${pad}px padding holds a ${inner}px child.`}
      >
        <div className="border bg-card p-2" style={{ borderRadius: RADIUS.card }}>
          <div className="flex h-12 items-center px-3 text-sm bg-secondary" style={{ borderRadius: inner }}>
            Inner {inner}px
          </div>
        </div>
      </Specimen>
    </Section>
  );
}

export function MotionSection() {
  return (
    <Section
      id="motion"
      title="Motion"
      description="One easing curve. Motion confirms something happened; it never decorates. Name the property that transitions."
    >
      <div className="grid gap-3 sm:grid-cols-4">
        {(
          [
            ["ease", MOTION.ease, "var(--ease)"],
            ["feedback", `${MOTION.feedback}ms`, "Hover, press, toggles"],
            ["menu", `${MOTION.menu}ms`, "Menus and popovers"],
            ["enter", `${MOTION.enter}ms`, "A new element arriving"],
          ] as const
        ).map(([name, value, use]) => (
          <div key={name} className="min-w-0 rounded-lg border bg-card p-3">
            <p className="font-mono text-xs">{name}</p>
            <p className="mt-1 break-words text-sm font-medium">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{use}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen label="Hover and press" source="components/ui/button.tsx" rule="Colour changes only, over the feedback duration. Hover and press the button.">
          <Button>Mark done</Button>
        </Specimen>
        <Specimen label="animate-chore-pop" source="tailwind.config.ts" rule="Plays once when a chore is completed. Replay it here.">
          <ReplayChore />
        </Specimen>
      </div>
    </Section>
  );
}

const ICONS = [
  { name: "LayoutDashboard", Icon: LayoutDashboard },
  { name: "Calendar", Icon: Calendar },
  { name: "ClipboardList", Icon: ClipboardList },
  { name: "ChefHat", Icon: ChefHat },
  { name: "ShoppingCart", Icon: ShoppingCart },
  { name: "ListChecks", Icon: ListChecks },
  { name: "CheckSquare", Icon: CheckSquare },
  { name: "Star", Icon: Star },
  { name: "Users", Icon: Users },
  { name: "Settings", Icon: Settings },
];

export function IconsSection() {
  return (
    <Section id="icons" title="Icons" description="Lucide only. No emoji as interface decoration.">
      <Specimen
        label="h-4 w-4 and h-5 w-5, strokeWidth 1.5 to 1.75"
        source="lucide-react"
        rule={`Use h-4 beside text and h-5 on their own, in the text role's colour. Tap targets stay at ${TOUCH_TARGET.default}px, ${TOUCH_TARGET.kiosk}px in kiosk mode.`}
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {ICONS.map(({ name, Icon }) => (
            <div key={name} className="flex min-w-0 items-center gap-2">
              <Icon className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
              <span className="truncate font-mono text-xs">{name}</span>
            </div>
          ))}
        </div>
      </Specimen>
      <Specimen
        label="BrandMark, 40px and 20px"
        source="components/brand-mark.tsx"
        rule="The logo is the one mark that isn't Lucide. 40px in the rail and on signed-out cards, 20px beside the household name. Never recoloured or on a tile."
      >
        <div className="flex items-center gap-6">
          <BrandMark className="h-10 w-10" />
          <p className="flex items-center gap-2 text-base font-medium">
            <BrandMark className="h-5 w-5 shrink-0" /> The Hendersons
          </p>
        </div>
      </Specimen>
    </Section>
  );
}

