import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { GenerateForm } from "./generate-form";
import { PageBody } from "@/components/page-body";

export default async function GenerateRecipePage() {
  await requireUser();
  return (
    <PageBody width="form">
      <PageHeader title="Generate a recipe with AI" parent={{ href: "/recipes", label: "Recipes" }} />
      <GenerateForm />
    </PageBody>
  );
}
