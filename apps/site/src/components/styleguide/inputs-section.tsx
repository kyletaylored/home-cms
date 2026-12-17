"use client";

import { useEffect, useRef, useState } from "react";
import { MEMBER_COLORS } from "@home-cms/shared";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { FilterChip, FilterChipGroup } from "@/components/ui/filter-chip";
import { ImageUpload, type ImageUploadStatus } from "@/components/ui/image-upload";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { Code, Section, Specimen } from "./specimen";

const CATALOG: ComboboxOption[] = [
  { value: "rice", label: "Rice", hint: "Grains" },
  { value: "chicken", label: "Chicken thighs", hint: "Meat" },
  { value: "carrot", label: "Carrots", hint: "Vegetables" },
  { value: "lentil", label: "Red lentils", hint: "Pulses" },
  { value: "yoghurt", label: "Greek yoghurt", hint: "Dairy" },
  { value: "apple", label: "Apples", hint: "Fruit" },
  { value: "oat", label: "Rolled oats", hint: "Grains" },
];

const RECIPES = ["Sticky chicken over rice", "Lentil soup", "Apple oat crumble", "Carrot and yoghurt dip", "Chicken noodle soup"];

function SearchDemo() {
  const [term, setTerm] = useState("");
  const matches = RECIPES.filter((r) => r.toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <div className="max-w-sm space-y-3">
      <SearchInput aria-label="Search recipes" placeholder="Search recipes" value={term} onValueChange={setTerm} />
      <ul className="space-y-1 text-sm" aria-live="polite">
        {matches.map((m) => (
          <li key={m}>{m}</li>
        ))}
        {matches.length === 0 && <li className="text-muted-foreground">No recipes match &ldquo;{term}&rdquo;</li>}
      </ul>
    </div>
  );
}

function ComboboxDemo() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <div className="max-w-sm">
      <Field label="Ingredient" helper="Type to filter; arrow keys and Enter to pick">
        {(c) => <Combobox {...c} options={CATALOG} value={value} onValueChange={setValue} placeholder="Choose an ingredient" searchPlaceholder="Search ingredients" />}
      </Field>
    </div>
  );
}

function AsyncComboboxDemo() {
  const [term, setTerm] = useState("");
  const [value, setValue] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<ComboboxOption | null>(null);
  const [options, setOptions] = useState<ComboboxOption[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!term.trim()) {
      setOptions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    // Fake search: this page has no server.
    timer.current = setTimeout(() => {
      setOptions(CATALOG.filter((o) => o.label.toLowerCase().includes(term.trim().toLowerCase())));
      setLoading(false);
    }, 700);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [term]);

  return (
    <div className="max-w-sm">
      <Field label="Catalog ingredient" helper="Results come from a search, with a loading row and an empty state">
        {(c) => (
          <Combobox
            {...c}
            options={picked && !options.some((o) => o.value === picked.value) ? [picked, ...options] : options}
            value={value}
            onValueChange={(v) => {
              // Keep the chosen option around so the trigger can still show its label after the next search.
              setPicked(options.find((o) => o.value === v) ?? (v === picked?.value ? picked : null));
              setValue(v);
            }}
            onSearchChange={setTerm}
            loading={loading}
            placeholder="Search the catalog"
            searchPlaceholder="Type an ingredient"
            emptyText={term.trim() ? "No matches. Try another spelling." : "Start typing to search"}
          />
        )}
      </Field>
    </div>
  );
}

export function SearchAndComboboxSection() {
  return (
    <Section
      id="search-and-combobox"
      title="Search and combobox"
      description="SearchInput finds things in a list on the page. Combobox picks one value from a list that is too long for a Select."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="SearchInput"
          isNew
          source="components/ui/search-input.tsx"
          rule="Always give it an aria-label. Esc or the clear button empties it, and the clear button returns focus to the field."
        >
          <SearchDemo />
        </Specimen>
        <Specimen
          label="Combobox"
          isNew
          source="components/ui/combobox.tsx"
          rule="Use it past about 7 options; fewer belong in a Select. Pass Field's control props so the label and errors stay wired."
        >
          <ComboboxDemo />
        </Specimen>
        <Specimen
          label="Combobox, searching the server"
          isNew
          className="md:col-span-2"
          rule="Give onSearchChange to turn off local filtering, debounce in the caller, and set loading while the request runs. The empty state says what to do next."
        >
          <AsyncComboboxDemo />
        </Specimen>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>The combobox trigger is a button with <Code>role=&quot;combobox&quot;</Code>; the list is a listbox with arrow-key, Home, End, Enter and Esc handling from cmdk.</li>
        <li><Code>IngredientAutocomplete</Code> keeps its own markup for now and moves to <Code>Combobox</Code> in a later change.</li>
      </ul>
    </Section>
  );
}

export function DateAndTimeSection() {
  const [day, setDay] = useState("2026-12-15");
  return (
    <Section
      id="date-and-time"
      title="Date and time"
      description="Native date and time inputs, styled like every other field. No custom calendar: the phone's own picker is the best one on a phone."
    >
      <div className="grid gap-6 md:grid-cols-3">
        <Specimen label="type=&quot;date&quot;" isNew source="components/ui/input.tsx" rule="For a due date, a birthday or a meal day. Store and send YYYY-MM-DD.">
          <Field label="Due date">{(c) => <Input {...c} type="date" value={day} onChange={(e) => setDay(e.target.value)} />}</Field>
        </Specimen>
        <Specimen label="type=&quot;time&quot;" isNew rule="For a time of day with no date, such as dinner time. Add step to round to 5 minutes.">
          <Field label="Dinner at">{(c) => <Input {...c} type="time" step={300} defaultValue="18:30" />}</Field>
        </Specimen>
        <Specimen label="type=&quot;datetime-local&quot;" isNew rule="For an event start. It has no time zone, so convert on save and say which zone the calendar uses.">
          <Field label="Starts">{(c) => <Input {...c} type="datetime-local" defaultValue="2026-12-15T18:30" />}</Field>
        </Specimen>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Use <Code>min</Code> and <Code>max</Code> to bound the range and show an inline error for the rest. Typed values can still be out of range.</li>
        <li>Browsers render these differently; don&apos;t rely on a width. Let the field fill its column.</li>
        <li>A week or month view that needs a visual calendar is the calendar screen, not a field.</li>
      </ul>
    </Section>
  );
}

function ImageUploadDemo() {
  const [value, setValue] = useState<string | null>(null);
  const [status, setStatus] = useState<ImageUploadStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  function pick(file: File) {
    setError(null);
    setStatus("uploading");
    setProgress(0);
    const url = URL.createObjectURL(file);
    // Fake upload: this page has no server.
    timer.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          if (timer.current) clearInterval(timer.current);
          setValue(url);
          setStatus("idle");
          return 100;
        }
        return p + 20;
      });
    }, 300);
  }

  return (
    <ImageUpload
      label="Recipe photo"
      alt="Chosen recipe photo"
      value={value}
      status={status}
      progress={progress}
      error={error}
      onSelect={pick}
      onRemove={() => {
        setValue(null);
        setStatus("idle");
      }}
    />
  );
}

export function ImageUploadSection() {
  return (
    <Section
      id="image-upload"
      title="Image upload"
      description="Picking a photo for a recipe or an avatar: choose or drop, preview, replace or remove, with uploading and error states."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label="Wide, live"
          isNew
          source="components/ui/image-upload.tsx"
          rule="Try a photo, a file that isn't an image, or one over 5 MB. It checks type and size before calling onSelect. The upload here is fake."
        >
          <ImageUploadDemo />
        </Specimen>
        <div className="space-y-6">
          <Specimen label="Round, empty (avatars)" rule="Round for people. The whole circle is the button and is at least 56px.">
            <ImageUpload label="Avatar" shape="round" value={null} onSelect={() => {}} onRemove={() => {}} />
          </Specimen>
          <Specimen label="Server error" rule="A failure from the API shows under the picker in words; the previous image stays so nothing is lost.">
            <ImageUpload label="Recipe photo" value={null} status="error" error="The server couldn't save that photo. Try again in a moment." onSelect={() => {}} onRemove={() => {}} />
          </Specimen>
        </div>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Limits match the API: JPEG, PNG or WebP, up to 5 MB. The component is presentational; the screen uploads and reports <Code>status</Code>, <Code>progress</Code> and <Code>error</Code>.</li>
        <li>Errors say what to do (&ldquo;choose a smaller one&rdquo;) and use <Code>role=&quot;alert&quot;</Code>.</li>
      </ul>
    </Section>
  );
}

const PEOPLE = [
  { id: "a", name: "Ana", color: MEMBER_COLORS[0] },
  { id: "b", name: "Ben", color: MEMBER_COLORS[1] },
  { id: "c", name: "Cleo", color: MEMBER_COLORS[2] },
];
const TAGS = ["Quick", "Vegetarian", "Freezer friendly"];

export function FilterChipsSection() {
  const [people, setPeople] = useState<string[]>(["a"]);
  const [tags, setTags] = useState<string[]>([]);
  const toggle = (list: string[], set: (v: string[]) => void, id: string, on: boolean) =>
    set(on ? [...list, id] : list.filter((x) => x !== id));

  return (
    <Section
      id="filter-chips"
      title="Filter chips"
      description="Toggles that narrow a list. Several can be on at once; Clear filters turns them all off."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen label="By member" isNew source="components/ui/filter-chip.tsx" rule="Member chips carry that person's MemberDot, because colour means a person. A pressed chip fills with the accent.">
          <FilterChipGroup label="Filter by person" activeCount={people.length} onClear={() => setPeople([])}>
            {PEOPLE.map((p) => (
              <FilterChip key={p.id} memberColor={p.color} pressed={people.includes(p.id)} onPressedChange={(on) => toggle(people, setPeople, p.id, on)}>
                {p.name}
              </FilterChip>
            ))}
          </FilterChipGroup>
        </Specimen>
        <Specimen label="By tag, with counts" isNew rule="Tag chips have no dot. A count says how many items match, so an empty result is no surprise.">
          <FilterChipGroup label="Filter by tag" activeCount={tags.length} onClear={() => setTags([])}>
            {TAGS.map((t, i) => (
              <FilterChip key={t} count={12 - i * 4} pressed={tags.includes(t)} onPressedChange={(on) => toggle(tags, setTags, t, on)}>
                {t}
              </FilterChip>
            ))}
          </FilterChipGroup>
        </Specimen>
        <Specimen label="Kiosk size" isNew className="md:col-span-2" rule="size=&quot;kiosk&quot; makes a 56px target for the wall display and Kids Mode.">
          <FilterChipGroup label="Filter by person (kiosk)" size="kiosk" activeCount={people.length} onClear={() => setPeople([])}>
            {PEOPLE.map((p) => (
              <FilterChip key={p.id} size="kiosk" memberColor={p.color} pressed={people.includes(p.id)} onPressedChange={(on) => toggle(people, setPeople, p.id, on)}>
                {p.name}
              </FilterChip>
            ))}
          </FilterChipGroup>
        </Specimen>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Each chip is a button with <Code>aria-pressed</Code>; the group has a label. Don&apos;t use chips to choose exactly one thing: that is a radio group or tabs.</li>
      </ul>
    </Section>
  );
}
