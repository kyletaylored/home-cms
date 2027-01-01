import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { findPairRequest } from "@/lib/auth/pair-requests";
import { hasRole } from "@/lib/auth/rbac";
import { getCurrentUser } from "@/lib/auth/session";
import { ApproveForm } from "./approve-form";

export const metadata: Metadata = { title: "Approve a kitchen screen" };

/** Where a new tablet's QR code leads. Opens signed out too, to say what to do. */
export default async function ApproveScreenPage(props: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await props.searchParams;
  const user = await getCurrentUser();

  if (!user) {
    return (
      <AuthCard title="Sign in first" description="Then scan the code on the tablet again.">
        <Button asChild className="w-full">
          <Link href="/login">Sign in</Link>
        </Button>
      </AuthCard>
    );
  }
  if (!hasRole(user, "family_manager")) {
    return (
      <AuthCard title="Ask a family manager" description="Only a family manager or an admin can set up a kitchen screen.">
        <HomeLink />
      </AuthCard>
    );
  }
  const request = typeof code === "string" ? findPairRequest(code) : null;
  if (!request) {
    return (
      <AuthCard
        title="No tablet is waiting with this code"
        description="A code works once, for 10 minutes. Open the page on the tablet again, and scan the new one."
      >
        <HomeLink />
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Set up a kitchen screen">
      <ApproveForm request={request} />
    </AuthCard>
  );
}

function HomeLink() {
  return (
    <Button asChild variant="outline" className="w-full">
      <Link href="/dashboard">Go to Home</Link>
    </Button>
  );
}
