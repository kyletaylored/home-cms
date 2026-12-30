import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

// The box stays small; its invisible ::after is the tap target. Give rows of checkboxes min-h-(--touch-target)
// so neighbouring targets don't overlap.
// Pass checked="indeterminate" for a partly selected group (shows a minus).
const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & {
    /** `lg` in a row whose whole point is ticking it off: a task, a list item. */
    size?: "default" | "lg";
  }
>(({ className, size = "default", ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "group/check peer relative h-5 w-5 shrink-0 rounded-sm bg-card pointer-coarse:h-6 pointer-coarse:w-6 kiosk:h-7 kiosk:w-7 after:absolute after:left-1/2 after:top-1/2 after:size-(--touch-target) after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] border-2 border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground aria-invalid:border-destructive aria-invalid:ring-destructive",
      size === "lg" && "h-8 w-8 rounded-md pointer-coarse:h-8 pointer-coarse:w-8 kiosk:h-10 kiosk:w-10",
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className={cn("flex h-full w-full items-center justify-center text-current")}>
      <Check strokeWidth={3} className="size-[85%] group-data-[state=indeterminate]/check:hidden" />
      <Minus strokeWidth={3} className="hidden size-[85%] group-data-[state=indeterminate]/check:block" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
