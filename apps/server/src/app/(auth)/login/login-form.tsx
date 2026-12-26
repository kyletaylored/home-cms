"use client";

import { useState } from "react";
import { loginAction } from "./actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { openWithFullLoad } from "@/lib/open-page";

export function LoginForm({ initialError }: { initialError?: string }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const formData = new FormData();
    formData.set("username", username);
    formData.set("password", password);
    formData.set("rememberMe", rememberMe ? "1" : "");
    let result: Awaited<ReturnType<typeof loginAction>>;
    try {
      result = await loginAction(formData);
    } catch {
      setSubmitting(false);
      setError("Something went wrong signing in. Try again.");
      return;
    }
    if ("error" in result) {
      setSubmitting(false);
      setError(result.error);
      return;
    }
    openWithFullLoad("/dashboard"); // stays busy until Home opens
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <Alert variant="error">{error}</Alert>}

      <Field label="Username or email">
        {(c) => (
          <Input {...c} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        )}
      </Field>
      <div className="space-y-2">
        <Field label="Password">
          {(c) => (
            <Input
              {...c}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          )}
        </Field>
        <a
          href="/forgot-password"
          className="inline-flex min-h-(--touch-target) items-center rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Forgot password?
        </a>
      </div>
      <div className="flex min-h-(--touch-target) items-center gap-2 pointer-coarse:gap-4">
        <Checkbox id="remember-me" checked={rememberMe} onCheckedChange={(v) => setRememberMe(v === true)} />
        <Label htmlFor="remember-me">Remember me</Label>
      </div>
      <Button type="submit" className="w-full" loading={submitting} disabled={!username.trim() || !password}>
        {submitting ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
