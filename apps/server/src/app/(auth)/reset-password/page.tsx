import { ResetPasswordForm } from "./reset-password-form";

export default async function ResetPasswordPage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const searchParams = await props.searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary/30 px-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-sm">
        <h1 className="mb-6 flex items-center gap-2 text-2xl font-semibold">
          <span aria-hidden>🌿</span> Set a new password
        </h1>

        {searchParams.token ? (
          <ResetPasswordForm token={searchParams.token} />
        ) : (
          <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            This reset link is missing its token — request a new one from{" "}
            <a href="/forgot-password" className="underline">
              the password reset page
            </a>
            .
          </p>
        )}
      </div>
    </main>
  );
}
