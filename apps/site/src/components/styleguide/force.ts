// Static stand-ins for pseudo-states, so a specimen shows hover or focus without a pointer. Apply to
// the wrapper around a control. Whole literals so Tailwind sees them. They mirror what the primitives
// do on :hover / :focus-visible / :active, and the "States" section labels each one as simulated.
export const FORCE_FOCUS =
  "[&_:is(button,input,textarea,[role=slider],[role=tab],[role=switch],[role=checkbox],a)]:outline-none [&_:is(button,input,textarea,[role=slider],[role=tab],[role=switch],[role=checkbox],a)]:ring-2 [&_:is(button,input,textarea,[role=slider],[role=tab],[role=switch],[role=checkbox],a)]:ring-ring [&_:is(button,input,textarea,[role=slider],[role=tab],[role=switch],[role=checkbox],a)]:ring-offset-2 [&_:is(button,input,textarea,[role=slider],[role=tab],[role=switch],[role=checkbox],a)]:ring-offset-background";

/** Hover fill per Button variant (the same step the variant's hover: class applies). */
export const BUTTON_HOVER: Record<string, string> = {
  default: "bg-primary/90",
  secondary: "bg-secondary/80",
  outline: "bg-accent text-accent-foreground",
  ghost: "bg-accent text-accent-foreground",
  destructive: "bg-destructive/90",
  link: "underline",
};
