/** Numbered instructions. Each step is one paragraph; the number sits in a leaf-green disc. */
export function RecipeSteps({ steps }: { steps: string[] }) {
  if (steps.length === 0) return <p className="text-sm text-muted-foreground">No instructions yet.</p>;
  return (
    <ol className="space-y-4">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium tabular-nums text-primary-foreground">
            {i + 1}
          </span>
          <p className="pt-0.5 text-sm leading-relaxed">{step}</p>
        </li>
      ))}
    </ol>
  );
}
