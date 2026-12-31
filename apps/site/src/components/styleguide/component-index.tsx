import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Copy } from "lucide-react";
import docs from "virtual:component-docs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { COMPONENT_GUIDE, COMPONENT_IDS, componentAnchor, componentTitle, type ComponentId, type ComponentStatus } from "./component-guide";
import { sectionTitle } from "./sections-meta";
import { Code, Section } from "./specimen";

const STATUS: Record<ComponentStatus, string> = {
  stable: "Stable",
  experimental: "Experimental: may still change",
  planned: "Planned: not built yet",
};
const LINK = "text-primary-text underline underline-offset-4";

function CopyButton({ text, name }: { text: string; name: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }
  const said = state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy. Select the code instead." : "";
  return (
    <div className="flex items-center gap-2">
      {/* Outside the button: a live region inside it would drop out of the button's name. */}
      <span role="status" className="text-sm text-muted-foreground">
        {said}
      </span>
      <Button variant="outline" size="sm" onClick={copy}>
        {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        Copy code<span className="sr-only"> for {name}</span>
      </Button>
    </div>
  );
}

function PropsTable({ id }: { id: ComponentId }) {
  const { props, inherits, className } = docs[id];
  const isFunction = /^[a-z]/.test(COMPONENT_GUIDE[id].names[0]);
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold">{isFunction ? "Takes" : "Props"}</h4>
      {props.map(({ of, props: rows }) => (
        // Read as a list on a phone: four columns of code don't fit there.
        <div key={of} className="divide-y rounded-md border">
          <p className="px-3 py-2 font-mono text-xs text-muted-foreground">{of}</p>
          {rows.map((prop) => (
            <div key={prop.name} className="grid gap-x-4 gap-y-1 px-3 py-2 text-sm md:grid-cols-[1fr_2fr]">
              <p className="min-w-0 break-words">
                <span className="font-mono text-xs font-medium">{prop.name}</span>
                {prop.required && <span className="ml-2 text-xs text-muted-foreground">Required</span>}
              </p>
              <div className="min-w-0 space-y-1">
                <p>
                  <Code className="break-words">{prop.type}</Code>
                  {prop.default && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      default <Code>{prop.default}</Code>
                    </span>
                  )}
                </p>
                {prop.note && <p className="text-muted-foreground">{prop.note}</p>}
              </div>
            </div>
          ))}
        </div>
      ))}
      {inherits ? (
        <p className="text-sm text-muted-foreground">
          {props.length > 0 ? "Also takes" : "Takes"} every prop of the HTML element or Radix part underneath.
        </p>
      ) : (
        (className || props.length === 0) && (
          <p className="text-sm text-muted-foreground">
            {className ? (
              <>
                {props.length > 0 ? "Also takes" : "Takes"} <Code>className</Code>.
              </>
            ) : (
              "None."
            )}
          </p>
        )
      )}
    </div>
  );
}

function Entry({ id }: { id: ComponentId }) {
  const entry = COMPONENT_GUIDE[id];
  const title = componentTitle(id);
  const status = entry.status ?? "stable";
  const doc = docs[id];
  return (
    <details id={componentAnchor(id)} className="group scroll-mt-6">
      <summary className="flex min-h-11 cursor-pointer list-none items-start gap-2 p-3 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
        <div className="grid min-w-0 flex-1 gap-x-4 gap-y-1 md:grid-cols-[1fr_2fr] md:items-baseline">
          <h3 className="min-w-0 break-words text-sm font-semibold">
            {title}
            {status !== "stable" && (
              <Badge variant="outline" className="ml-2">
                {status === "planned" ? "Planned" : "Experimental"}
              </Badge>
            )}
          </h3>
          <p className="text-sm text-muted-foreground">{entry.use}</p>
        </div>
      </summary>
      <div className="space-y-5 px-3 pb-5 pt-2 md:pl-9">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <a href={`#${entry.section}`} className={LINK}>
            {entry.specimen === false ? "Belongs to" : "See it live under"} {sectionTitle(entry.section)}
          </a>
          <Code>{entry.path}</Code>
        </p>
        {doc && (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold">Code</h4>
                <CopyButton text={doc.code} name={title} />
              </div>
              {/* Focusable, so a keyboard can scroll it sideways. */}
              <pre tabIndex={0} role="group" aria-label={`Code for ${title}`} className="overflow-x-auto rounded-md bg-secondary p-3 font-mono text-xs leading-relaxed">
                <code>{doc.code}</code>
              </pre>
            </div>
            <PropsTable id={id} />
          </>
        )}
        <dl className="space-y-3 text-sm">
          {entry.instead && (
            <div>
              <dt className="font-semibold">When to use something else</dt>
              <dd className="text-muted-foreground">{entry.instead}</dd>
            </div>
          )}
          <div>
            <dt className="font-semibold">Accessibility</dt>
            <dd className="text-muted-foreground">{entry.accessibility}</dd>
          </div>
          <div>
            <dt className="font-semibold">Related</dt>
            <dd className="flex flex-wrap gap-x-3 gap-y-1">
              {entry.related.map((other) => (
                <a key={other} href={`#${componentAnchor(other)}`} className={LINK}>
                  {componentTitle(other as ComponentId)}
                </a>
              ))}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Status</dt>
            <dd className="text-muted-foreground">{STATUS[status]}</dd>
          </div>
        </dl>
      </div>
    </details>
  );
}

/** Opens the entry a link points at. Browsers scroll to a closed <details> but don't open it. */
function useOpenLinkedEntry() {
  useEffect(() => {
    function open(id: string) {
      const target = id.startsWith("component-") ? document.getElementById(id) : null;
      if (!(target instanceof HTMLDetailsElement)) return;
      target.open = true;
      target.scrollIntoView();
      target.querySelector("summary")?.focus({ preventScroll: true });
    }
    // Every id here is plain letters and hyphens, so the hash needs no decoding (which throws on "#100%").
    const fromHash = () => open(window.location.hash.slice(1));
    // A second click on the same link changes nothing in the address, so hashchange alone would miss it.
    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#component-"]') : null;
      if (link && link.hash === window.location.hash) open(link.hash.slice(1));
    }
    fromHash();
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick);
    };
  }, []);
}

export function ComponentIndexSection() {
  useOpenLinkedEntry();
  return (
    <Section
      id="component-index"
      title="Component index"
      description="Reuse these before writing new markup. Open one for its code, its props and when to use it. Props and code are read from the app when this page is built."
      preview={false}
    >
      <div className="divide-y overflow-hidden rounded-lg border bg-card">
        {COMPONENT_IDS.map((id) => (
          <Entry key={id} id={id} />
        ))}
      </div>
    </Section>
  );
}
