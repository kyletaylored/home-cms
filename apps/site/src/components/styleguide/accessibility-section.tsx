import { FOCUS_RING, MEMBER_COLORS, MOTION } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MemberDot } from "@/components/member-dot";
import { Code, Section, Specimen } from "./specimen";
import { FORCE_FOCUS } from "./force";
import { StatusLine } from "./tokens-sections";

const CONTRACT: { name: string; keys: string; label: string; aria: string }[] = [
  { name: "Button", keys: "Enter or Space activates", label: "Visible text. Icon-only buttons (size=\"icon\") must have aria-label", aria: "Loading sets aria-busy and aria-disabled and ignores clicks, but keeps focus; the label is only made transparent, so the name is unchanged" },
  { name: "Input, Textarea", keys: "Type; Tab moves on", label: "A visible Label via htmlFor (Field does this). Placeholder is never the label", aria: "aria-invalid plus aria-describedby to the error and helper; aria-required when required" },
  { name: "Select", keys: "Enter, Space or arrows open; arrows move; Enter picks; Esc closes", label: "A Label for the trigger id, or aria-label", aria: "Radix sets the combobox and listbox roles; aria-invalid for errors" },
  { name: "Checkbox", keys: "Space toggles", label: "A Label with htmlFor, or aria-label in a table cell", aria: "aria-checked is true, false or mixed (indeterminate)" },
  { name: "Switch", keys: "Space or Enter toggles", label: "A Label with htmlFor, or aria-label", aria: "role=switch with aria-checked; the change applies at once, so say so near it" },
  { name: "Tabs", keys: "Arrows move between triggers; Home and End jump; Tab leaves the list", label: "Each trigger's text; give the list an aria-label when its purpose isn't obvious", aria: "role=tablist, tab and tabpanel; aria-selected; disabled triggers are skipped" },
  { name: "Slider", keys: "Arrows step; Home and End jump; PageUp and PageDown step by more", label: "aria-label naming the value being set", aria: "role=slider with aria-valuemin, max and now; show the value in text too" },
  { name: "Dialog, Sheet", keys: "Esc closes; Tab stays inside; focus returns to the opener", label: "DialogTitle (required) and a description", aria: "role=dialog, aria-modal; the rest of the page is hidden from screen readers (aria-hidden) and focus is trapped" },
  { name: "Toast", keys: "Never takes focus; F8 moves to the toast area, then Esc dismisses", label: "Title and description text", aria: "Announced politely. Never the only place an error appears" },
  { name: "Interactive card", keys: "Tab to focus; Enter follows the link", label: "The card's visible name is the link text", aria: "One link per card, not nested buttons" },
];

export function AccessibilitySection() {
  return (
    <Section
      id="accessibility"
      title="Accessibility"
      description="What every component owes a keyboard, a screen reader and someone who can't tell colours apart."
    >
      <div className="space-y-3">
        <h3 className="text-base font-medium">Component contract</h3>
        <div className="overflow-x-auto rounded-lg border bg-card">
          <div className="min-w-[760px] divide-y md:min-w-0">
            <div className="grid grid-cols-[130px_1.2fr_1.2fr_1.2fr] gap-4 bg-background p-3 text-xs text-muted-foreground">
              <p>Component</p>
              <p>Keyboard</p>
              <p>Accessible name</p>
              <p>ARIA and announcements</p>
            </div>
            {CONTRACT.map((row) => (
              <div key={row.name} className="grid grid-cols-[130px_1.2fr_1.2fr_1.2fr] gap-4 p-3 text-sm">
                <p className="font-mono text-xs">{row.name}</p>
                <p className="min-w-0 text-muted-foreground">{row.keys}</p>
                <p className="min-w-0 text-muted-foreground">{row.label}</p>
                <p className="min-w-0 text-muted-foreground">{row.aria}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Radix supplies most of the keyboard and ARIA behaviour. These are the parts the screen still has to get right.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label={`Focus ring: ${FOCUS_RING.width}px, offset ${FOCUS_RING.offset}px`}
          source="FOCUS_RING"
          rule="Never remove it with outline-none unless the ring replaces it. The ring is on keyboard focus only (focus-visible), so a tap doesn't flash it. Shown forced on."
        >
          <div className={`flex flex-wrap items-center gap-4 ${FORCE_FOCUS}`}>
            <Button variant="outline">Cancel</Button>
            <Input aria-label="Recipe name" defaultValue="Chili" className="w-40" />
          </div>
        </Specimen>
        <Specimen
          label="Reduced motion"
          source="app/globals.css"
          rule={`With prefers-reduced-motion: reduce, animations run once in 0.01ms and transitions are off, which covers chore-pop, float-up, the entrance fades and the ${MOTION.feedback}ms colour steps. A loading spinner holds still, so the busy state is also in aria-busy and the disabled button.`}
        >
          <p className="text-sm text-muted-foreground">
            Turn on &quot;reduce motion&quot; in your system settings and replay the chore animation under Motion: it settles at once.
          </p>
        </Specimen>
      </div>

      <Specimen
        label="Status without colour"
        rule="A person is a fill, avatar or dot plus their name. A warning is an icon plus words. Colour reinforces; it is never the only signal. Text reaches 4.5:1 in both themes."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 text-sm">
            <span className="flex items-center gap-2">
              <MemberDot color={MEMBER_COLORS[4]} /> Kid 1
            </span>
            <span className="flex items-center gap-2">
              <MemberDot color={MEMBER_COLORS[1]} /> Kid 2
            </span>
            <span className="flex items-center gap-2">
              <MemberDot color={null} /> Dinner, nobody assigned
            </span>
          </div>
          <div className="space-y-1">
            <StatusLine role="warning">Kid 2 avoids peanuts</StatusLine>
            <StatusLine role="error">Couldn&apos;t save, try again</StatusLine>
            <StatusLine role="success">Saved</StatusLine>
          </div>
        </div>
      </Specimen>

      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Errors are text next to the field with an icon, announced with <Code>role=&quot;alert&quot;</Code>, and the field gets <Code>aria-invalid</Code>.</li>
        <li>Icons beside text are <Code>aria-hidden</Code>; an icon that stands alone needs an accessible name.</li>
        <li>Tap targets are 44px, and 56px in kiosk mode and Kids Mode. The primitives grow by themselves on a touch screen and in kiosk mode; with a mouse, <Code>Button</Code> stays 36px high. A hand-built control uses <Code>min-h-(--touch-target)</Code>.</li>
        <li>Heading levels follow the page: one h1 from <Code>PageHeader</Code>, then h2 for sections.</li>
      </ul>
    </Section>
  );
}
