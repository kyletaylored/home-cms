"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { completeSetup } from "./actions";
import { AuthCard } from "@/components/auth-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Step = 1 | 2 | 3;

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [householdName, setHouseholdName] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    try {
      await completeSetup(formData);
      router.push("/login");
    } catch (e) {
      setSubmitting(false);
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  return (
    <AuthCard title="Welcome to Home CMS" description={`Step ${step} of 3`} width="md">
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
        <div className="space-y-4">
          <p className="text-sm">
            Ready to create <span className="font-medium">{householdName}</span>&apos;s Home CMS account for{" "}
            <span className="font-medium">{name}</span>.
          </p>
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
