import { requireUser } from "@/lib/auth/session";
import { GenerateForm } from "./generate-form";

export default async function GenerateRecipePage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Generate a recipe with AI</h1>
      <GenerateForm />
    </div>
  );
}
