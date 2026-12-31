import { createContext, useContext, useState } from "react";
import { MonitorSmartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { COMPONENT_GUIDE, COMPONENT_IDS, componentAnchor, componentTitle } from "./component-guide";
import { sectionNumber } from "./sections-meta";
import { SizePreview } from "./size-preview";

/** True in the page a size preview loads, which shows one section and none of the controls around it. */
export const BareSection = createContext(false);

export function Code({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <code className={cn("break-all rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-xs", className)}>
      {children}
    </code>
  );
}

export function Section({
  id,
  title,
  description,
  children,
  preview = true,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
  /** Off for sections that are only text, where another width shows nothing new. */
  preview?: boolean;
}) {
  const bare = useContext(BareSection);
  const [previewing, setPreviewing] = useState(false);
  const components = COMPONENT_IDS.filter((key) => COMPONENT_GUIDE[key].section === id);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 space-y-5">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h2 id={`${id}-title`} className="text-lg font-medium">
            <span className="mr-2 font-mono text-sm tabular-nums text-muted-foreground">{sectionNumber(id)}</span>
            {title}
          </h2>
          {!bare && preview && (
            <Button variant="outline" size="sm" aria-expanded={previewing} onClick={() => setPreviewing(!previewing)}>
              <MonitorSmartphone aria-hidden />
              {previewing ? "Close preview" : "Preview sizes"}
              <span className="sr-only"> of {title}</span>
            </Button>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        {!bare && components.length > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">
            Code and props:{" "}
            {components.map((key, i) => (
              <span key={key}>
                {i > 0 && ", "}
                <a href={`#${componentAnchor(key)}`} className="text-primary-text underline underline-offset-4">
                  {componentTitle(key)}
                </a>
              </span>
            ))}
          </p>
        )}
      </div>
      {previewing && <SizePreview section={id} title={title} />}
      {children}
    </section>
  );
}

/** One live specimen: the component, then its token or class name, source path and one usage rule. */
export function Specimen({
  label,
  source,
  rule,
  children,
  className,
  stageClassName,
}: {
  label: string;
  source?: string;
  rule: string;
  children: React.ReactNode;
  className?: string;
  stageClassName?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      <div className={cn("rounded-lg border bg-background p-4", stageClassName)}>{children}</div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-mono text-xs">{label}</span>
        {source && <Code>{source}</Code>}
      </div>
      <p className="text-sm text-muted-foreground">{rule}</p>
    </div>
  );
}
