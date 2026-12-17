import { cn } from "@/lib/utils";

/**
 * What an error boundary or a missing page shows: a short title, one sentence on what to do, and one
 * or two actions. `fullScreen` is for the root boundary and the not-found page, which have no app
 * shell around them; inside the shell the panel sits in the page area. See DESIGN.md.
 */
export function ErrorPanel({
  title,
  description,
  actions,
  fullScreen = false,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  fullScreen?: boolean;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        fullScreen ? "min-h-screen px-4" : "py-16",
        className,
      )}
    >
      <h1 className="text-lg font-medium">{title}</h1>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {actions && <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}
