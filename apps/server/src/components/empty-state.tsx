import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * What a section shows when it has nothing yet: say what's empty and the next step, in plain words
 * ("No chores due today"), with one optional action. No illustrations, no exclamation marks. See DESIGN.md.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center",
        className,
      )}
    >
      {Icon && <Icon className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} aria-hidden />}
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
