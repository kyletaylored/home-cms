"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginAction } from "./actions";

export function LoginForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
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
      setError("Something went wrong signing in. Please try again.");
      return;
    }
    setSubmitting(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <p className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <label className="mb-4 block text-sm font-medium">
        Username or email
        <input
          className="mt-1 w-full rounded-md border bg-background px-3 py-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
        />
      </label>
      <label className="mb-2 block text-sm font-medium">
        Password
        <input
          type="password"
          className="mt-1 w-full rounded-md border bg-background px-3 py-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
      </label>
      <a href="/forgot-password" className="mb-4 inline-block text-xs text-muted-foreground transition-colors hover:text-foreground">
        Forgot password?
      </a>
      <label className="mb-6 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
        />
        Remember me
      </label>
      <button
        type="submit"
        className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
        disabled={submitting || !username.trim() || !password}
      >
        {submitting ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
