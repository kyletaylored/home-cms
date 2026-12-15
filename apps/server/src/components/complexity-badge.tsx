import { COMPLEXITY_LABELS } from "@home-cms/shared";

export function ComplexityBadge({ complexity }: { complexity: number }) {
  const label = COMPLEXITY_LABELS[complexity] ?? `Level ${complexity}`;

  return (
    <span
      className="inline-flex items-center rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground"
      aria-label={`Complexity: ${label}`}
    >
      {label}
    </span>
  );
}
