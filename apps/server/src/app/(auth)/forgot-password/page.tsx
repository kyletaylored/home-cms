import { ForgotPasswordForm } from "./forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary/30 px-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-sm">
        <h1 className="mb-2 flex items-center gap-2 text-2xl font-semibold">
          <span aria-hidden>🌿</span> Reset your password
        </h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Enter your username or email — if an account matches and email is configured, we&apos;ll
          send a reset link.
        </p>

        <ForgotPasswordForm />

        <a href="/login" className="mt-4 block text-center text-xs text-muted-foreground transition-colors hover:text-foreground">
          Back to sign in
        </a>
      </div>
    </main>
  );
}
