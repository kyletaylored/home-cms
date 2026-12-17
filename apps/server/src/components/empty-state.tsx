import { CircleCheck, Lock, Plus, SearchX, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Which kind of "nothing here" this is. Each variant has a default icon and a live-region role, and the
 * all-done variant is the only one that uses the accent:
 *  - default / first-use: nothing exists yet; invite the first one (action: "Add a chore")
 *  - filtered: filters hide everything; action clears them
 *  - all-done: everything is complete; calm, accent icon, no action needed
 *  - unavailable: a feature is off or loading failed; action retries or explains
 *  - no-permission: the user can't do this; say who can
 */
export type EmptyStateVariant = "default" | "first-use" | "filtered" | "all-done" | "unavailable" | "no-permission";

const VARIANT_ICON: Partial<Record<EmptyStateVariant, LucideIcon>> = {
  "first-use": Plus,
  filtered: SearchX,
  "all-done": CircleCheck,
  unavailable: TriangleAlert,
  "no-permission": Lock,
};

/**
 * What a section shows when it has nothing yet: say what's empty and the next step, in plain words
 * ("No chores due today"), with one optional action. No illustrations, no exclamation marks. See DESIGN.md.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  variant = "default",
  className,
}: {
  /** Overrides the variant's default icon. */
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  variant?: EmptyStateVariant;
  className?: string;
}) {
  const Icon = icon ?? VARIANT_ICON[variant];
  return (
    <div
      // A polite status: a static alert present on load would not be announced anyway.
      role={variant === "unavailable" ? "status" : undefined}
      data-variant={variant}
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg border px-6 py-10 text-center",
        variant === "all-done" ? "border-solid bg-primary-light" : "border-dashed",
        className,
      )}
    >
      {Icon && (
        <Icon
          className={cn("h-5 w-5", variant === "all-done" ? "text-primary-text" : "text-muted-foreground")}
          strokeWidth={1.5}
          aria-hidden
        />
      )}
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
