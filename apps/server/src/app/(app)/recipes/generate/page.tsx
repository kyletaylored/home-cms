import { PageHeader } from "@/components/page-header";
import { hasRole } from "@/lib/auth/rbac";
import { requireUser } from "@/lib/auth/session";
import { AI_PROVIDER_LABELS, getActiveProviderStatus } from "@/lib/ai/activeProvider";
import { GenerateForm } from "./generate-form";
import { PageBody } from "@/components/page-body";

export default async function GenerateRecipePage() {
  const user = await requireUser();
  const aiStatus = await getActiveProviderStatus();
  return (
    <PageBody width="form">
      <PageHeader title="Generate a recipe with AI" parent={{ href: "/recipes", label: "Recipes" }} />
      <GenerateForm
        aiConfigured={aiStatus.configured}
        aiProviderLabel={AI_PROVIDER_LABELS[aiStatus.provider]}
        isAdmin={hasRole(user, "admin")}
      />
    </PageBody>
  );
}
