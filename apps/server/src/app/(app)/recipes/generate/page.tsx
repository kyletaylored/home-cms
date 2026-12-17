import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { GenerateForm } from "./generate-form";

export default async function GenerateRecipePage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader className="mb-0" title="Generate a recipe with AI" />
      <GenerateForm />
    </div>
  );
}
