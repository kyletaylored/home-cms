import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        // bg-secondary (not bg-transparent) gives the field a visible fill
        // distinct from both bg-background (dialogs) and bg-card (page
        // cards) — previously the input had no fill at all, so its
        // boundary was only a thin border, easy to miss against either
        // surface.
        "flex h-9 w-full rounded-md border border-input bg-secondary px-3 py-1 text-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-date-and-time-value]:text-left [&::-webkit-datetime-edit]:p-0",
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export { Input };
