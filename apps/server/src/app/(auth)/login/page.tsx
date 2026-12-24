import { LoginForm } from "./login-form";
import { AuthCard } from "@/components/auth-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getGoogleOAuthCredentials } from "@/lib/auth/google-oauth-settings";

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied:
    "No Home CMS account matches that Google account. Sign in with your username and password, then link Google from your profile.",
};

export default async function LoginPage(
  props: {
    searchParams: Promise<{ error?: string; reset?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const googleLoginEnabled = (await getGoogleOAuthCredentials()) !== null;
  const initialError = searchParams.error
    ? (ERROR_MESSAGES[searchParams.error] ?? "Sign-in failed. Try again.")
    : undefined;

  return (
    <AuthCard title="Sign in to Home CMS">
      {searchParams.reset === "1" && (
        <Alert variant="success" className="mb-4">
          Password reset. Sign in with your new password.
        </Alert>
      )}

      <LoginForm initialError={initialError} />

      {googleLoginEnabled && (
        <>
          <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button asChild variant="outline" className="w-full">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full-page navigation into NextAuth's own route handler, not an app route Link can optimize */}
            <a href="/api/google-auth/signin/google-login?callbackUrl=/planner">Sign in with Google</a>
          </Button>
        </>
      )}
    </AuthCard>
  );
}
