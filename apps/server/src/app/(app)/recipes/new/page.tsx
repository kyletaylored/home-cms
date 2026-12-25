import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { getActiveProviderStatus } from "@/lib/ai/activeProvider";
import { NewRecipeForm } from "./new-recipe-form";
import { PageBody } from "@/components/page-body";

export default async function NewRecipePage() {
  await requireUser();
  const { configured: hasAiProvider } = await getActiveProviderStatus();
  return (
    <PageBody width="form">
      <PageHeader title="New recipe" parent={{ href: "/recipes", label: "Recipes" }} />
      <NewRecipeForm hasAiProvider={hasAiProvider} />
    </PageBody>
  );
}
