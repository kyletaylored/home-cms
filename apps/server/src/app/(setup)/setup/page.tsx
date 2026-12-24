"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { completeSetup } from "./actions";
import { AuthCard } from "@/components/auth-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  StarterPackPicker,
  recommendedPacks,
  toPackRequest,
  type PackSelection,
} from "@/components/starter-pack-picker";

type Step = 1 | 2 | 3;

const PACK_GROUPS = [
  { kind: "chores", label: "Chores" },
  { kind: "rewards", label: "Rewards" },
  { kind: "lists", label: "Lists" },
] as const;

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [householdName, setHouseholdName] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [packs, setPacks] = useState<PackSelection>(recommendedPacks);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    const formData = new FormData();
    formData.set("householdName", householdName);
    formData.set("name", name);
    formData.set("username", username);
    formData.set("email", email);
    formData.set("password", password);
    formData.set("starterPacks", JSON.stringify(toPackRequest(packs)));
    try {
      await completeSetup(formData);
      router.push("/login");
    } catch (e) {
      setSubmitting(false);
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  return (
    <AuthCard title="Welcome to Home CMS" description={`Step ${step} of 3`} width={step === 3 ? "lg" : "md"}>
      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <Field label="What should we call your household?">
            {(c) => (
              <Input {...c} value={householdName} onChange={(e) => setHouseholdName(e.target.value)} placeholder="Our Family" />
            )}
          </Field>
          <Button className="w-full" disabled={!householdName.trim()} onClick={() => setStep(2)}>
            Next
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <Field label="Your name">
            {(c) => <Input {...c} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Username">
            {(c) => <Input {...c} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />}
          </Field>
          <Field label="Email" helper="Optional, for password recovery">
            {(c) => <Input {...c} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <Field label="Password">
            {(c) => (
              <Input
                {...c}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button variant="outline" className="w-full" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              className="w-full"
              disabled={!name.trim() || !username.trim() || password.length < 8}
              onClick={() => setStep(3)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Pick what fits <span className="font-medium text-foreground">{householdName}</span>. You can change or
            delete anything later, and some easy recipes are already in.
          </p>
          {PACK_GROUPS.map(({ kind, label }) => (
            <section key={kind} className="space-y-2" aria-label={label}>
              <h2 className="text-base font-medium">{label}</h2>
              <StarterPackPicker kind={kind} value={packs} onChange={setPacks} />
            </section>
          ))}
          <div className="flex gap-2">
            <Button variant="outline" className="w-full" onClick={() => setStep(2)} disabled={submitting}>
              Back
            </Button>
            <Button className="w-full" onClick={handleSubmit} loading={submitting}>
              {submitting ? "Creating..." : "Finish setup"}
            </Button>
          </div>
        </div>
      )}
    </AuthCard>
  );
}
