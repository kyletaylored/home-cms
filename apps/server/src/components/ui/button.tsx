import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Heights are for a mouse. On a touch screen every size grows to 44px, and to 56px in kiosk mode, through
// --touch-target (globals.css).
// Icons inside a button get a gap-2 gap and a 16px default size (an icon that sets its own h-* or
// size-* keeps it). Icon-only buttons use size="icon" and must carry an aria-label. Full width is
// className="w-full" (primary form actions on phones, below sm).
const buttonVariants = cva(
  "relative inline-flex min-h-(--touch-target) items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[color,background-color,transform] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress [&_svg]:shrink-0 [&_svg:not([class*='size-']):not([class*='_h-']):not([class^='h-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-card text-foreground hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs kiosk:px-5 kiosk:text-sm",
        // The main actions in a page header.
        lg: "h-12 px-5 text-base font-semibold",
        icon: "h-10 w-10 min-w-(--touch-target)",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /**
   * Swaps the label for a centred spinner without changing the button's width and sets aria-busy and
   * aria-disabled. Clicks (and implicit form submits) are ignored while loading, but the button keeps
   * focus, and the label is only made transparent, so the accessible name is unchanged.
   */
  loading?: boolean;
}

function preventWhileLoading(event: React.MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, onClick, children, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }));
    if (asChild) {
      return (
        <Slot className={classes} ref={ref} onClick={onClick} {...(disabled ? { disabled } : {})} {...props}>
          {children}
        </Slot>
      );
    }
    return (
      <button
        className={classes}
        ref={ref}
        disabled={disabled}
        aria-busy={loading || undefined}
        aria-disabled={loading || undefined}
        // Only a loading button gets a handler of its own: Server Components render Button too, and they
        // can't pass functions. Loading is always client state anyway.
        onClick={loading ? preventWhileLoading : onClick}
        {...props}
      >
        {loading && <Loader2 className="absolute animate-spin" aria-hidden />}
        {loading ? <span className="inline-flex items-center gap-2 opacity-0">{children}</span> : children}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
