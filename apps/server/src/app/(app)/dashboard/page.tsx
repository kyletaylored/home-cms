import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { getDashboardData } from "@/lib/dashboard/getDashboardData";
import { DashboardGrid } from "@/components/dashboard/dashboard-grid";
import { getOnboardingSteps } from "@/lib/onboarding/getOnboardingSteps";
import { OnboardingCard } from "@/components/onboarding-card";
import { PageBody } from "@/components/page-body";

export default async function DashboardPage() {
  const user = await requireUser();
  const isAdmin = hasRole(user, "admin");
  // Not on a shared kitchen screen, where anyone could hide it for the whole household.
  const isKiosk = (await cookies()).get("kiosk_mode")?.value === "1";
  const [data, onboarding] = await Promise.all([
    getDashboardData(user.id),
    isAdmin && !isKiosk ? getOnboardingSteps() : null,
  ]);

  return (
    <PageBody>
      <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
      {onboarding && <OnboardingCard steps={onboarding} />}
      <DashboardGrid {...data} isAdmin={isAdmin} isKiosk={isKiosk} />
    </PageBody>
  );
}
