"use client";

import { useState } from "react";
import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Code, Section, Specimen } from "./specimen";
import { StatusLine } from "./tokens-sections";

const NAME_MAX = 40;
const NOTE_MAX = 120;

type Status = "idle" | "saving" | "saved" | "failed";

function AddMemberForm() {
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(DEFAULT_MEMBER_COLOR);
  const [note, setNote] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [simulateError, setSimulateError] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Enter a name so the family can tell who this is");
      document.getElementById("sg-member-name")?.focus();
      setStatus("idle");
      return;
    }
    setNameError(null);
    setStatus("saving");
    // Fake request: this page has no server.
    setTimeout(() => setStatus(simulateError ? "failed" : "saved"), 800);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-5" aria-label="Add a family member">
      <Field id="sg-member-name" label="Name" required error={nameError} value={name} maxLength={NAME_MAX} helper="Shown on chores and the calendar">
        {(c) => (
          <Input
            {...c}
            value={name}
            maxLength={NAME_MAX}
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
              if (status !== "saving") setStatus("idle");
            }}
          />
        )}
      </Field>
      <div className="space-y-2">
        <p className="text-sm font-medium leading-none">Colour</p>
        <ColorPicker value={color} onChange={setColor} />
        <p className="text-xs text-muted-foreground">Their dot on everything they own</p>
      </div>
      <Field label="Note" value={note} maxLength={NOTE_MAX} helper="Optional. Allergies and favourites go here">
        {(c) => <Textarea {...c} value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} />}
      </Field>

      <div aria-live="polite" className="space-y-2">
        {status === "saved" && <StatusLine role="success">Added {name.trim()} to the family</StatusLine>}
        {status === "failed" && (
          <StatusLine role="error">
            Couldn&apos;t save {name.trim()}. Your changes are still here; check the connection and try again.
          </StatusLine>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" loading={status === "saving"} className="w-full sm:w-auto">
          {status === "failed" ? "Try again" : "Add member"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full sm:w-auto"
          onClick={() => {
            setName("");
            setNote("");
            setNameError(null);
            setStatus("idle");
          }}
        >
          Clear
        </Button>
      </div>

      <div className="flex items-center gap-2 border-t pt-4">
        <Switch id="sg-sim-error" checked={simulateError} onCheckedChange={setSimulateError} />
        <Label htmlFor="sg-sim-error" className="text-muted-foreground">
          Simulate a server error (specimen only)
        </Label>
      </div>
    </form>
  );
}

export function FormsSection() {
  const [counter, setCounter] = useState("Sticky chicken over rice");
  return (
    <Section
      id="forms"
      title="Forms"
      description="One Field wraps a label, a control, a hint and an error, and wires the ids and ARIA between them."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen label="Required" source="components/ui/field.tsx" rule="Required fields say so in words, in the label row. Never an asterisk or colour alone.">
          <Field label="Recipe name" required>
            {(c) => <Input {...c} defaultValue="" />}
          </Field>
        </Specimen>
        <Specimen label="Helper text" rule="One short line under the control that says what to enter or why. Linked with aria-describedby.">
          <Field label="Servings" helper="How many people this feeds">
            {(c) => <Input {...c} type="number" defaultValue={4} />}
          </Field>
        </Specimen>
        <Specimen label="Inline error" rule="An icon and a sentence under the field, announced when it appears. The border turns destructive via aria-invalid. Say how to fix it.">
          <Field label="Email" required error="Enter an address like name@example.com">
            {(c) => <Input {...c} defaultValue="parent@home" />}
          </Field>
        </Specimen>
        <Specimen label="Character counter" rule="For fields with a real limit. Shows used / allowed beside the helper; the input also enforces maxLength.">
          <Field label="Description" value={counter} maxLength={60} helper="One line for the recipe card">
            {(c) => <Input {...c} value={counter} maxLength={60} onChange={(e) => setCounter(e.target.value)} />}
          </Field>
        </Specimen>
        <Specimen
          label="Disabled and read-only"
          rule="Disabled: dimmed, skipped by the keyboard, not submitted. Read-only: looks normal, can be focused and copied, is submitted. Use read-only to show a value the user can't change."
          className="md:col-span-2"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Invite code (disabled)" helper="Available once the family is set up">
              {(c) => <Input {...c} defaultValue="" disabled />}
            </Field>
            <Field label="Household (read-only)" helper="Change this in Settings">
              {(c) => <Input {...c} defaultValue="The Taylors" readOnly />}
            </Field>
          </div>
        </Specimen>
      </div>

      <Specimen
        label="Add a family member"
        rule="Validates on submit, keeps what was typed, shows a loading button, then a success or a recoverable error message. Everything here is client-side: the 800ms save is fake. Under sm the main action is full width."
      >
        <AddMemberForm />
      </Specimen>

      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Validate on submit first, then clear each error as the user fixes that field. Don&apos;t scold on blur for a field they haven&apos;t finished.</li>
        <li>An error says what is wrong and how to fix it. A server failure also says the work is kept. Use <Code>role=&quot;alert&quot;</Code> for errors and <Code>aria-live=&quot;polite&quot;</Code> for confirmations.</li>
        <li>On submit with errors, move focus to the first invalid field.</li>
        <li>Existing forms in the app still lay out label and control by hand; they move to <Code>Field</Code> one screen at a time.</li>
      </ul>
    </Section>
  );
}
