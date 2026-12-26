import { AuthCard } from "@/components/auth-card";
import { PairForm } from "./pair-form";

export default async function PairPage(props: {
  searchParams: Promise<{ code?: string; token?: string }>;
}) {
  const searchParams = await props.searchParams;
  const initialCode = typeof searchParams.code === "string" ? searchParams.code : "";
  const initialToken = typeof searchParams.token === "string" ? searchParams.token : "";

  return (
    <AuthCard
      title="Connect this screen"
      description="Enter the setup code from Settings, or confirm the link you opened."
    >
      <PairForm initialCode={initialCode} initialToken={initialToken} />
    </AuthCard>
  );
}
