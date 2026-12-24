import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { getDashboardData } from "@/lib/dashboard/getDashboardData";
import { DashboardGrid } from "@/components/dashboard/dashboard-grid";
import { PageBody } from "@/components/page-body";

export default async function DashboardPage() {
  const user = await requireUser();
  const data = await getDashboardData(user.id);

  return (
    <PageBody>
      <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
      <DashboardGrid {...data} isAdmin={hasRole(user, "admin")} />
    </PageBody>
  );
}
