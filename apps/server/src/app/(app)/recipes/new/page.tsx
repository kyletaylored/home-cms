import { requireUser } from "@/lib/auth/session";
import { NewRecipeForm } from "./new-recipe-form";

export default async function NewRecipePage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">New recipe</h1>
      <NewRecipeForm />
    </div>
  );
}
