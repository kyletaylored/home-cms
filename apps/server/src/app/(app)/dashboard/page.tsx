import { cookies } from "next/headers";
import { requireUserOrDevice } from "@/lib/auth/session";
import { hasRole, isChild } from "@/lib/auth/rbac";
import { getDashboardData } from "@/lib/dashboard/getDashboardData";
import { DashboardGrid } from "@/components/dashboard/dashboard-grid";
import { getOnboardingSteps } from "@/lib/onboarding/getOnboardingSteps";
import { OnboardingCard } from "@/components/onboarding-card";
import { PageBody } from "@/components/page-body";
import { PageHeader } from "@/components/page-header";

export default async function DashboardPage() {
  const actor = await requireUserOrDevice();
  const isDevice = actor.kind === "device";
  const isAdmin = !isDevice && hasRole(actor.user, "admin");
  // Not on a shared kitchen screen, where anyone could hide it for the whole household, nor for a child.
  const isKiosk = isDevice || isChild(actor.user) || (await cookies()).get("kiosk_mode")?.value === "1";
  const [data, onboarding] = await Promise.all([
    getDashboardData(
      actor.kind === "user" ? { userId: actor.user.id, isChild: isChild(actor.user), sharedScreen: isKiosk && !isChild(actor.user) } : { screenOfMemberId: actor.device.addedByMemberId },
    ),
    isAdmin && !isKiosk ? getOnboardingSteps() : null,
  ]);

  return (
    <PageBody>
      <PageHeader title="Home" />
      {onboarding && <OnboardingCard steps={onboarding} />}
      <DashboardGrid {...data} isAdmin={isAdmin} isKiosk={isKiosk} />
    </PageBody>
  );
}
