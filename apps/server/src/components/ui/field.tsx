import * as React from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

export interface FieldControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  "aria-required"?: true;
}

export interface FieldProps {
  label: string;
  /** Receives the id, aria-describedby, aria-invalid and aria-required to spread onto the control. */
  children: (control: FieldControlProps) => React.ReactNode;
  /** Quiet hint under the control. */
  helper?: React.ReactNode;
  /** Inline message with an icon, announced when it appears (role="alert"). Shown above the helper in the description order. */
  error?: React.ReactNode;
  required?: boolean;
  /** With maxLength, shows "12 / 80" beside the helper. */
  value?: string;
  maxLength?: number;
  className?: string;
  id?: string;
}

/**
 * Label + control + helper + error for one form field. It wires htmlFor, aria-describedby,
 * aria-invalid and a visible "Required" marker, so no field relies on colour alone.
 *
 *   <Field label="Name" required error={err}>{(c) => <Input {...c} value={v} onChange={...} />}</Field>
 */
export function Field({ label, children, helper, error, required, value, maxLength, className, id }: FieldProps) {
  const autoId = React.useId();
  const base = id ?? `field-${autoId.replace(/:/g, "")}`;
  const helperId = `${base}-helper`;
  const errorId = `${base}-error`;
  const counterId = `${base}-count`;
  const showCounter = maxLength !== undefined && value !== undefined;
  const describedBy =
    [error ? errorId : null, helper ? helperId : null, showCounter ? counterId : null].filter(Boolean).join(" ") ||
    undefined;

  const control: FieldControlProps = {
    id: base,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
    "aria-required": required ? true : undefined,
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={base}>{label}</Label>
        {required && <span className="text-xs text-muted-foreground">Required</span>}
      </div>
      {children(control)}
      {(helper || showCounter) && (
        <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
          {helper ? <p id={helperId}>{helper}</p> : <span />}
          {showCounter && (
            <p id={counterId} className="shrink-0 tabular-nums">
              {value.length} / {maxLength}
            </p>
          )}
        </div>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
