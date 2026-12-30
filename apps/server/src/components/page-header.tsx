import { Breadcrumbs } from "@/components/breadcrumbs";
import { cn } from "@/lib/utils";

/**
 * Every app page starts with this: a sentence-case title, an optional one-line description, and at
 * most one primary and one secondary action on the right, both with `size="lg"`. A page below a main section passes `parent`, which
 * adds the back button and breadcrumb. See DESIGN.md.
 */
export function PageHeader({
  title,
  description,
  actions,
  parent,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** The section this page belongs to. Needs a plain-text `title`. */
  parent?: { href: string; label: string };
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-start justify-between gap-4", className)}>
      {parent && (
        <div className="w-full min-w-0">
          <Breadcrumbs parent={parent} current={String(title)} />
        </div>
      )}
      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-bold leading-9 tracking-tight sm:text-[2rem] sm:leading-10">{title}</h1>
        {description && <p className="mt-1 text-[15px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
