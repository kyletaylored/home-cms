import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";

export interface ProgressProps extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  /** Visible label. When set, a row above the bar shows it with the value as text ("3 of 5"). */
  label?: React.ReactNode;
  /** Text for the value, e.g. "3 of 5". Defaults to the rounded percentage. Pass `false` to hide it. */
  valueText?: string | false;
}

// Determinate only: it reports a value, it never sets one. The bar is not the only place the number
// appears: the label row repeats it as text, and Radix sets aria-valuenow/min/max.
const Progress = React.forwardRef<React.ElementRef<typeof ProgressPrimitive.Root>, ProgressProps>(
  ({ className, value, max = 100, label, valueText, ...props }, ref) => {
    const labelId = React.useId();
    const clamped = Math.min(Math.max(value ?? 0, 0), max);
    const percent = (clamped / max) * 100;
    const text = valueText === false ? null : (valueText ?? `${Math.round(percent)}%`);
    const bar = (
      <ProgressPrimitive.Root
        ref={ref}
        value={clamped}
        max={max}
        aria-labelledby={label ? labelId : undefined}
        getValueLabel={() => text ?? `${Math.round(percent)}%`}
        className={cn("relative h-2 w-full overflow-hidden rounded-full bg-secondary", className)}
        {...props}
      >
        <ProgressPrimitive.Indicator
          className="h-full w-full bg-primary transition-[transform] duration-300 ease-out"
          style={{ transform: `translateX(-${100 - percent}%)` }}
        />
      </ProgressPrimitive.Root>
    );
    if (!label) return bar;
    return (
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span id={labelId}>{label}</span>
          {text && <span className="tabular-nums text-muted-foreground">{text}</span>}
        </div>
        {bar}
      </div>
    );
  },
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
