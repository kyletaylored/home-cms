import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

// The box stays small; its invisible ::after is the tap target. Give rows of checkboxes min-h-(--touch-target)
// so neighbouring targets don't overlap.
// Pass checked="indeterminate" for a partly selected group (shows a minus).
const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "group/check peer relative h-4 w-4 shrink-0 rounded-sm pointer-coarse:h-5 pointer-coarse:w-5 kiosk:h-6 kiosk:w-6 after:absolute after:left-1/2 after:top-1/2 after:size-(--touch-target) after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] border border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground aria-invalid:border-destructive aria-invalid:ring-destructive",
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className={cn("flex items-center justify-center text-current")}>
      <Check className="h-3.5 w-3.5 group-data-[state=indeterminate]/check:hidden" />
      <Minus className="hidden h-3.5 w-3.5 group-data-[state=indeterminate]/check:block" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
