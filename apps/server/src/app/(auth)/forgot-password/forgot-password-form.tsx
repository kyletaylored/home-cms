"use client";

import { useState } from "react";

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
      <p className="rounded-md bg-primary/10 p-3 text-sm text-primary">
        If an account matches, we&apos;ve sent a password reset link to its email address.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <label className="mb-6 block text-sm font-medium">
        Username or email
        <input
          className="mt-1 w-full rounded-md border bg-background px-3 py-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="username"
        />
      </label>
      <button
        type="submit"
        className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
        disabled={submitting || !identifier.trim()}
      >
        {submitting ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}
