import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { NewRecipeForm } from "./new-recipe-form";

export default async function NewRecipePage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="New recipe" />
      <NewRecipeForm />
    </div>
  );
}
