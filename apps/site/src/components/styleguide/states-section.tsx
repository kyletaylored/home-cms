import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecipeCard } from "@/components/recipe-card";
import { Code, Section } from "./specimen";
import { BUTTON_HOVER, FORCE_FOCUS } from "./force";
import { RECIPE } from "./components-sections";

const COLUMNS = ["Default", "Hover", "Focus-visible", "Active", "Disabled", "Loading", "Selected", "Invalid"] as const;

/** undefined = the state does not apply; "same" / "none" are labelled gaps in the app today. */
type Cell = React.ReactNode | undefined | "same-as-hover" | "no-change";

function CellView({ value, head }: { value: Cell; head: string }) {
  let body: React.ReactNode = value;
  if (value === undefined) body = <span className="text-xs text-muted-foreground">Not applicable</span>;
  if (value === "no-change") body = <span className="text-xs text-muted-foreground">No change</span>;
  if (value === "same-as-hover") body = <span className="text-xs text-muted-foreground">Same as hover</span>;
  return (
    <div className="flex min-h-14 min-w-0 flex-col justify-center gap-1 p-3">
      <span className="text-xs text-muted-foreground md:hidden">{head}</span>
      <div className="min-w-0">{body}</div>
    </div>
  );
}

function Row({ name, cells }: { name: string; cells: Cell[] }) {
  return (
    <div className="grid grid-cols-2 border-b last:border-b-0 md:grid-cols-[150px_repeat(8,minmax(0,1fr))]">
      <p className="col-span-2 p-3 font-mono text-xs md:col-span-1 md:flex md:items-center">{name}</p>
      {COLUMNS.map((head, i) => (
        <CellView key={head} value={cells[i]} head={head} />
      ))}
    </div>
  );
}

const focus = (node: React.ReactNode) => <div className={FORCE_FOCUS}>{node}</div>;
const VARIANTS = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;

function buttonRow(variant: (typeof VARIANTS)[number]) {
  const b = (props: React.ComponentProps<typeof Button> = {}) => (
    <Button variant={variant} size="sm" {...props}>
      Save
    </Button>
  );
  return (
    <Row
      key={variant}
      name={`Button ${variant}`}
      cells={[
        b(),
        b({ className: BUTTON_HOVER[variant] }),
        focus(b()),
        "same-as-hover",
        b({ disabled: true }),
        b({ loading: true }),
        undefined,
        undefined,
      ]}
    />
  );
}

const sel = (props: React.ComponentProps<typeof SelectTrigger> = {}) => (
  <Select>
    <SelectTrigger aria-label="Assigned to" {...props}>
      <SelectValue placeholder="Choose" />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="a">Parent</SelectItem>
    </SelectContent>
  </Select>
);

const tab = (props: { value?: string; disabled?: boolean }) => (
  <Tabs value={props.value ?? "none"}>
    <TabsList>
      <TabsTrigger value="week" disabled={props.disabled}>
        Week
      </TabsTrigger>
    </TabsList>
  </Tabs>
);

export function StatesSection() {
  return (
    <Section
      id="states"
      title="States"
      description="Every interactive component in each state it can be in. Hover, focus and active are simulated with the same classes the component applies, so they show without a pointer."
    >
      <div className="overflow-x-auto rounded-lg border bg-card">
        <div className="md:min-w-[900px] lg:min-w-0">
          <div className="hidden border-b bg-secondary/50 md:grid md:grid-cols-[150px_repeat(8,minmax(0,1fr))]">
            <p className="p-3 text-xs text-muted-foreground">Component</p>
            {COLUMNS.map((c) => (
              <p key={c} className="p-3 text-xs text-muted-foreground">
                {c}
              </p>
            ))}
          </div>
          {VARIANTS.map(buttonRow)}
          <Row
            name="Input"
            cells={[
              <Input key="d" aria-label="Name" defaultValue="Maple" />,
              "no-change",
              focus(<Input aria-label="Name" defaultValue="Maple" />),
              "no-change",
              <Input key="x" aria-label="Name" defaultValue="Maple" disabled />,
              undefined,
              undefined,
              <Input key="i" aria-label="Name" defaultValue="" aria-invalid />,
            ]}
          />
          <Row
            name="Textarea"
            cells={[
              <Textarea key="d" aria-label="Note" defaultValue="Likes it mild" className="min-h-14" />,
              "no-change",
              focus(<Textarea aria-label="Note" defaultValue="Likes it mild" className="min-h-14" />),
              "no-change",
              <Textarea key="x" aria-label="Note" defaultValue="Likes it mild" className="min-h-14" disabled />,
              undefined,
              undefined,
              <Textarea key="i" aria-label="Note" className="min-h-14" aria-invalid />,
            ]}
          />
          <Row
            name="Select trigger"
            cells={[
              sel(),
              "no-change",
              focus(sel()),
              "no-change",
              sel({ disabled: true }),
              undefined,
              undefined,
              sel({ "aria-invalid": true }),
            ]}
          />
          <Row
            name="Checkbox"
            cells={[
              <Checkbox key="d" aria-label="Kid friendly" />,
              "no-change",
              focus(<Checkbox aria-label="Kid friendly" />),
              "no-change",
              <Checkbox key="x" aria-label="Kid friendly" disabled />,
              undefined,
              <div key="s" className="flex gap-3">
                <Checkbox aria-label="Checked" defaultChecked />
                <Checkbox aria-label="Indeterminate" checked="indeterminate" />
              </div>,
              <Checkbox key="i" aria-label="Kid friendly" aria-invalid />,
            ]}
          />
          <Row
            name="Switch"
            cells={[
              <Switch key="d" aria-label="Show weekends" />,
              "no-change",
              focus(<Switch aria-label="Show weekends" />),
              "no-change",
              <Switch key="x" aria-label="Show weekends" disabled />,
              undefined,
              <Switch key="s" aria-label="Show weekends" defaultChecked />,
              undefined,
            ]}
          />
          <Row
            name="Tabs trigger"
            cells={[
              tab({}),
              "no-change",
              focus(tab({})),
              "no-change",
              tab({ disabled: true }),
              undefined,
              tab({ value: "week" }),
              undefined,
            ]}
          />
          <Row
            name="Slider"
            cells={[
              <Slider key="d" defaultValue={[3]} min={1} max={5} aria-label="Complexity" />,
              "no-change",
              focus(<Slider defaultValue={[3]} min={1} max={5} aria-label="Complexity" />),
              "no-change",
              <Slider key="x" defaultValue={[3]} min={1} max={5} aria-label="Complexity" disabled />,
              undefined,
              undefined,
              undefined,
            ]}
          />
          <Row
            name="Interactive card"
            cells={[
              <RecipeCard key="d" recipe={RECIPE} size="compact" />,
              <div key="h" className="[&_a]:bg-secondary">
                <RecipeCard recipe={RECIPE} size="compact" />
              </div>,
              focus(<RecipeCard recipe={RECIPE} size="compact" />),
              "no-change",
              undefined,
              undefined,
              undefined,
              undefined,
            ]}
          />
        </div>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          <span className="text-foreground">Hover</span> is a colour step on buttons and cards. Inputs, checkboxes, switches, tabs and sliders have no separate hover style today; the focus ring and the control itself carry the state.
        </li>
        <li>
          <span className="text-foreground">Active</span> has no separate press style yet. Buttons look the same as hover while pressed. The design rule allows a 0.97 scale; it is not built.
        </li>
        <li>
          <span className="text-foreground">Loading</span> is <Code>{"<Button loading>"}</Code>: a centred spinner, the same width, disabled and <Code>aria-busy</Code>.
        </li>
        <li>
          <span className="text-foreground">Invalid</span> is the <Code>aria-invalid</Code> attribute, which sets a destructive border. Pair it with an inline message (see Forms).
        </li>
        <li>
          Disabled controls sit at 50% opacity and ignore pointer input. Tell the user why in nearby text; do not rely on the dimming.
        </li>
      </ul>
    </Section>
  );
}
