"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function PairForm({
  initialCode,
  initialToken,
}: {
  initialCode: string;
  initialToken: string;
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasToken = Boolean(initialToken.trim());

  async function submitPair(payload: { code?: string; token?: string }) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/devices/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          json?.error?.message ??
            "Setup code is invalid or expired. Ask a parent for a new link.",
        );
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (hasToken && !code.trim()) {
      void submitPair({ token: initialToken.trim() });
      return;
    }
    const trimmed = code.trim();
    if (!trimmed) {
      setError("Enter the 6-character setup code from Settings.");
      return;
    }
    void submitPair({ code: trimmed });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <Alert variant="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {hasToken ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This screen will open in kiosk mode without needing a password. You can remove it any
            time from Settings.
          </p>
          <Button type="submit" loading={submitting} className="w-full">
            Connect this screen
          </Button>
        </div>
      ) : (
        <>
          <Field
            label="Setup code"
            htmlFor="pairing-code"
            helper="Six characters from Settings, such as ABC-123"
          >
            <Input
              id="pairing-code"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="ABC-123"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
              className="text-center text-lg tracking-wider tabular-nums"
            />
          </Field>

          <Button type="submit" loading={submitting} disabled={!code.trim()} className="w-full">
            Connect this screen
          </Button>
        </>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Need to sign in with an account instead?{" "}
        <Link href="/login" className="text-primary-text underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
