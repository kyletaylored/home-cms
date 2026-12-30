import { TriangleAlert } from "lucide-react";

/** "Overdue", as the one filled warning in the app: something is late and someone has to act. */
export function OverdueTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-destructive px-1.5 py-0.5 font-semibold text-destructive-foreground">
      <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden />
      Overdue
    </span>
  );
}
