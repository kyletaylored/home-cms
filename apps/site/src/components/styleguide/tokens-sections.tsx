import { CircleAlert, Check, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { BREAKPOINTS, ELEVATION, FOCUS_RING, ICON_SIZE, SEMANTIC, Z_INDEX, type SemanticRole } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Code, Section, Specimen } from "./specimen";
import { FORCE_FOCUS } from "./force";

const SEMANTIC_VIEW: Record<SemanticRole, { Icon: LucideIcon; wrap: string; text: string; token: string }> = {
  success: { Icon: Check, wrap: "bg-primary-light text-primary-text", text: "Saved", token: "primary-text on primary-light" },
  error: { Icon: CircleAlert, wrap: "text-destructive", text: "Name is required", token: "destructive text, icon" },
  warning: { Icon: TriangleAlert, wrap: "text-foreground", text: "Kid 2 avoids peanuts", token: "foreground text, icon" },
  info: { Icon: Info, wrap: "text-foreground", text: "Syncs every 15 minutes", token: "foreground text, icon" },
};

/** One status message: always an icon plus words, so it never relies on colour. */
export function StatusLine({ role, children }: { role: SemanticRole; children?: React.ReactNode }) {
  const v = SEMANTIC_VIEW[role];
  return (
    <p className={`flex items-start gap-2 rounded-md px-2 py-1.5 text-sm ${v.wrap}`}>
      <v.Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
      <span>{children ?? v.text}</span>
    </p>
  );
}

const Z_USE: Record<keyof typeof Z_INDEX, string> = {
  base: "Page content",
  sticky: "z-10: phone tab bar, in-card overlays, autocomplete lists, info tooltips",
  dropdown: "z-20: the dashboard add-widget menu",
  overlay: "z-50: select menu, notification panel, dialog, alert dialog, sheet and their backdrops",
  toast: "z-[100]: toasts, above any open dialog",
};

const ELEVATION_ROWS = [
  { key: "flat", name: "Hairline only", cls: "", use: "Page, cards, inputs, badges, tables. Depth comes from surface steps and a 1px border." },
  { key: "floating", name: "Floating", cls: "shadow-sm", use: "Popovers, menus, select lists, tooltips: layers that open over content." },
  { key: "modal", name: "Modal", cls: "shadow-lg", use: "Dialogs, sheets and toasts. The only place a shadow is allowed to be noticeable." },
] as const;

export function SystemTokensSection() {
  return (
    <Section
      id="system-tokens"
      title="Status, layers and focus"
      description="How the system says success or error without new hues, which layer sits above which, where a shadow is allowed, and what focus looks like."
    >
      <div className="space-y-3">
        <h3 className="text-base font-medium">Semantic roles</h3>
        <div className="divide-y rounded-lg border bg-card">
          {(Object.keys(SEMANTIC) as SemanticRole[]).map((role) => (
            <div key={role} className="grid gap-2 p-3 md:grid-cols-[120px_1fr_1fr] md:items-center md:gap-4">
              <p className="font-mono text-sm">{role}</p>
              <StatusLine role={role} />
              <p className="text-sm text-muted-foreground">{SEMANTIC_VIEW[role].token}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          No new hues. Success is the accent, error is <Code>destructive</Code>. Warning and info are plain text with an icon, so
          colour is never the only signal. Source: <Code>SEMANTIC</Code>.
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-medium">Elevation</h3>
        <div className="grid gap-4 md:grid-cols-3">
          {ELEVATION_ROWS.map((row) => (
            <div key={row.key} className="min-w-0 space-y-2">
              <div className={`flex h-20 items-center justify-center rounded-lg bg-popover text-sm ${row.cls}`}>
                {ELEVATION[row.key].shadow === "none" ? "no shadow" : ELEVATION[row.key].shadow}
              </div>
              <p className="text-sm font-medium">{row.name}</p>
              <p className="text-sm text-muted-foreground">{row.use}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Only floating layers get a shadow. On the page, depth is the step from background to card. Source: <Code>ELEVATION</Code>.
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-medium">Z-index</h3>
        <div className="divide-y rounded-lg border bg-card">
          {(Object.keys(Z_INDEX) as (keyof typeof Z_INDEX)[]).map((key) => (
            <div key={key} className="grid gap-1 p-3 md:grid-cols-[120px_80px_1fr] md:items-baseline md:gap-4">
              <p className="font-mono text-sm">{key}</p>
              <p className="font-mono text-sm tabular-nums">{Z_INDEX[key]}</p>
              <p className="text-sm text-muted-foreground">{Z_USE[key]}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Use a step from this scale, not a new number. A page-level layer never goes above <Code>overlay</Code>. Source: <Code>Z_INDEX</Code>.
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-medium">Breakpoints</h3>
        <div className="space-y-2 rounded-lg border bg-card p-4">
          {(Object.keys(BREAKPOINTS) as (keyof typeof BREAKPOINTS)[]).map((key) => (
            <div key={key} className="flex items-center gap-3">
              <span className="w-24 shrink-0 font-mono text-xs">
                {key} {BREAKPOINTS[key]}
              </span>
              <div className="h-3 rounded-sm bg-primary" style={{ width: `${(BREAKPOINTS[key] / BREAKPOINTS.xl) * 100}%` }} />
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          The Tailwind defaults, used with <Code>sm:</Code>, <Code>md:</Code>, <Code>lg:</Code>. Source: <Code>BREAKPOINTS</Code>.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label={`Icon sizes: ${ICON_SIZE.inline} / ${ICON_SIZE.nav} / ${ICON_SIZE.touch}px`}
          source="ICON_SIZE"
          rule="16px (h-4) beside text, 20px (h-5) for navigation, 24px (h-6) for standalone touch targets. Lucide, stroke 1.5 to 1.75."
        >
          <div className="flex items-end gap-6 text-muted-foreground">
            {(["inline", "nav", "touch"] as const).map((k) => (
              <div key={k} className="flex flex-col items-center gap-1">
                <Info style={{ width: ICON_SIZE[k], height: ICON_SIZE[k] }} strokeWidth={1.5} aria-hidden />
                <span className="font-mono text-xs">{k} {ICON_SIZE[k]}</span>
              </div>
            ))}
          </div>
        </Specimen>
        <Specimen
          label={`Focus ring: ${FOCUS_RING.width}px, offset ${FOCUS_RING.offset}px`}
          source="FOCUS_RING"
          rule="Every focusable control shows the same ring on keyboard focus: ring-2 ring-ring, offset 2 over the page background. Shown here forced on; tab through the page to see the real one."
        >
          <div className={`flex flex-wrap items-center gap-4 ${FORCE_FOCUS}`}>
            <Button>Save</Button>
            <Input aria-label="Recipe name" defaultValue="Chili" className="w-40" />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}
