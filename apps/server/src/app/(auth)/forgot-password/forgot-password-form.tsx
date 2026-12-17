"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    // Always show the same confirmation regardless of the response — the
    // API itself never reveals whether the identifier matched an account.
    await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier }),
    });
    setSubmitting(false);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <Alert variant="success">
        If an account matches, we&apos;ve sent a password reset link to its email address.
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Username or email">
        {(c) => (
          <Input {...c} value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" />
        )}
      </Field>
      <Button type="submit" className="w-full" loading={submitting} disabled={!identifier.trim()}>
        {submitting ? "Sending..." : "Send reset link"}
      </Button>
    </form>
  );
}
