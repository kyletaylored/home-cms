import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { getDashboardData } from "@/lib/dashboard/getDashboardData";
import { DashboardGrid } from "@/components/dashboard/dashboard-grid";

export default async function DashboardPage() {
  const user = await requireUser();
  const data = await getDashboardData(user.id);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
      <DashboardGrid {...data} isAdmin={hasRole(user, "admin")} />
    </div>
  );
}
