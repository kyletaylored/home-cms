import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { PairForm } from "./pair-form";

export const metadata: Metadata = { title: "Set up a kitchen screen" };

/** Where a setup link from Settings opens on the new tablet. Public: nobody signs in on it. */
export default function PairPage() {
  return (
    <AuthCard
      title="Set up this screen"
      description="This tablet becomes a shared kitchen screen. Nobody signs in on it, and you can remove it in Settings."
    >
      <PairForm />
    </AuthCard>
  );
}
