import { cn } from "@/lib/utils";
import { sectionNumber } from "./sections-meta";

export function Code({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <code className={cn("break-all rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-xs", className)}>
      {children}
    </code>
  );
}

export function NewTag() {
  return <span className="text-xs font-medium text-primary-text">New</span>;
}

export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 space-y-5">
      <div>
        <h2 id={`${id}-title`} className="text-lg font-medium">
          <span className="mr-2 font-mono text-sm tabular-nums text-muted-foreground">{sectionNumber(id)}</span>
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

/** One live specimen: the component, then its token or class name, source path and one usage rule. */
export function Specimen({
  label,
  source,
  rule,
  isNew,
  children,
  className,
  stageClassName,
}: {
  label: string;
  source?: string;
  rule: string;
  isNew?: boolean;
  children: React.ReactNode;
  className?: string;
  stageClassName?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      <div className={cn("rounded-lg border bg-background p-4", stageClassName)}>{children}</div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-mono text-xs">{label}</span>
        {isNew && <NewTag />}
        {source && <Code>{source}</Code>}
      </div>
      <p className="text-sm text-muted-foreground">{rule}</p>
    </div>
  );
}
