import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { NewRecipeForm } from "./new-recipe-form";
import { PageBody } from "@/components/page-body";

export default async function NewRecipePage() {
  await requireUser();
  return (
    <PageBody width="form">
      <PageHeader title="New recipe" parent={{ href: "/recipes", label: "Recipes" }} />
      <NewRecipeForm />
    </PageBody>
  );
}
