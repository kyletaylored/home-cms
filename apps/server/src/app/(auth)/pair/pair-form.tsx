"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { openWithFullLoad } from "@/lib/open-page";
import { AskForApproval } from "./ask-for-approval";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** The token of a setup link, which comes after "#" so that it is never sent with the page request. */
function useLinkToken(): string {
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  return new URLSearchParams(hash.slice(1)).get("token") ?? "";
}

export function PairForm() {
  const token = useLinkToken();
  const [failedToken, setFailedToken] = useState("");
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const usesLink = token !== "" && token !== failedToken;

  async function pair(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/devices/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(usesLink ? { token } : { code }),
      });
      if (res.ok) {
        openWithFullLoad("/dashboard");
        return; // stay busy until Home opens
      }
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setError(json?.error?.message ?? "Something went wrong. Try again");
      // A used or expired link never works again, so ask for a code instead.
      if (usesLink && res.status === 401) setFailedToken(token);
    } catch {
      setError("Couldn't reach the server. Try again");
    }
    setSaving(false);
  }

  // A link that didn't work leads to the field for a code too, next to the reason.
  if (!usesLink && !typing && !failedToken) {
    return (
      <div className="space-y-4">
        <AskForApproval />
        <Button type="button" variant="ghost" className="min-h-(--touch-target) w-full" onClick={() => setTyping(true)}>
          Enter a setup code instead
        </Button>
        <SignInLink />
      </div>
    );
  }

  return (
    <form onSubmit={pair} className="space-y-4">
      {error && <Alert variant="error" title="Couldn't set up this screen">{error}</Alert>}
      {!usesLink && (
        <Field label="Setup code" helper="From Settings, under Screens">
          {(control) => (
            <Input
              {...control}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="ABC-123"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="min-h-(--touch-target) uppercase placeholder:normal-case"
            />
          )}
        </Field>
      )}
      <Button type="submit" className="min-h-(--touch-target) w-full" loading={saving} disabled={!usesLink && !code.trim()}>
        Set up this screen
      </Button>
      <SignInLink />
    </form>
  );
}

function SignInLink() {
  return (
    <p className="text-center text-sm text-muted-foreground">
      <Link href="/login" className="text-primary-text underline">
        Sign in instead
      </Link>
    </p>
  );
}
