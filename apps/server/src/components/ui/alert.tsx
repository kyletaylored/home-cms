"use client";

import * as React from "react";
import { cva } from "class-variance-authority";
import { CircleAlert, Check, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Roles come from SEMANTIC in @home-cms/shared design.ts: no new hues. Success is the accent on
// primary-light, error is destructive text, warning and info are plain foreground text with an icon.
// Every variant carries an icon and words, so none depends on colour. An alert persists until the
// condition is gone or the user dismisses it; a toast is temporary and a badge is metadata.
const alertVariants = cva("relative flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-sm", {
  variants: {
    variant: {
      info: "bg-card text-foreground",
      success: "border-transparent bg-primary-light text-primary-text",
      warning: "bg-card text-foreground",
      error: "bg-card text-destructive",
    },
  },
  defaultVariants: { variant: "info" },
});

export type AlertVariant = "info" | "success" | "warning" | "error";

const ICONS = { info: Info, success: Check, warning: TriangleAlert, error: CircleAlert } as const;

export interface AlertProps extends Omit<React.ComponentProps<"div">, "title"> {
  variant?: AlertVariant;
  /** Short heading. The description (children) follows it. */
  title?: React.ReactNode;
  /** One optional action, usually a small `Button`/link such as "Try again". */
  action?: React.ReactNode;
  /** Shows a close button. The alert hides itself, and calls `onDismiss` if given. */
  dismissible?: boolean;
  onDismiss?: () => void;
}

function Alert({ className, variant = "info", title, action, dismissible, onDismiss, children, ...props }: AlertProps) {
  const [open, setOpen] = React.useState(true);
  if (!open) return null;
  const Icon = ICONS[variant];
  return (
    <div
      data-slot="alert"
      data-variant={variant}
      // Errors interrupt; everything else is announced politely.
      // Errors use role="alert", which announces only when the alert appears after load; one present
      // on first render is read in page order like any other content.
      role={variant === "error" ? "alert" : "status"}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 space-y-1">
        {title && (
          <p data-slot="alert-title" className="font-medium">
            {title}
          </p>
        )}
        {children && (
          <div
            data-slot="alert-description"
            className={cn("text-sm", variant === "info" || variant === "warning" ? "text-muted-foreground" : "")}
          >
            {children}
          </div>
        )}
        {action && <div className="pt-1">{action}</div>}
      </div>
      {dismissible && (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => {
            setOpen(false);
            onDismiss?.();
          }}
          className="-m-2 flex h-9 w-9 min-h-(--touch-target) min-w-(--touch-target) shrink-0 items-center justify-center rounded-md transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="alert-title" className={cn("font-medium", className)} {...props} />;
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export { Alert, AlertTitle, AlertDescription, alertVariants };
