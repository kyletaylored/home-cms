import { ResetPasswordForm } from "./reset-password-form";
import { AuthCard } from "@/components/auth-card";
import { Alert } from "@/components/ui/alert";

export default async function ResetPasswordPage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const searchParams = await props.searchParams;

  return (
    <AuthCard title="Set a new password">
      {searchParams.token ? (
        <ResetPasswordForm token={searchParams.token} />
      ) : (
        <Alert variant="error">
          This reset link is missing its token. Request a new one from{" "}
          <a href="/forgot-password" className="underline">
            the password reset page
          </a>
          .
        </Alert>
      )}
    </AuthCard>
  );
}
