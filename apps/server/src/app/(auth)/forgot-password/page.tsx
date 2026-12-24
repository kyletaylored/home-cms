import { ForgotPasswordForm } from "./forgot-password-form";
import { AuthCard } from "@/components/auth-card";

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Reset your password"
      description="Enter your username or email. If an account matches and email is set up, we'll send a reset link."
    >
      <ForgotPasswordForm />

      <a
        href="/login"
        className="mt-4 flex min-h-(--touch-target) items-center justify-center rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Back to sign in
      </a>
    </AuthCard>
  );
}
