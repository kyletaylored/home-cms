import { Copy, Info, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { ToastAction } from "@/components/ui/toast";
import { toast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { Code, Section, Specimen } from "./specimen";

export function ToastsSection() {
  return (
    <Section
      id="toasts"
      title="Toasts"
      description="A short confirmation that appears over the page and leaves by itself. Success uses the accent, error uses destructive text with a hairline, info is neutral. Each has an icon, so none depends on colour."
    >
      <Toaster />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Success, error, info"
          source="components/ui/toast.tsx"
          isNew
          rule="Say what happened in a few words. Errors announce assertively (role status, aria-live assertive); the rest politely. A toast is never the only place an error shows."
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => toast({ variant: "success", title: "Recipe saved", description: "Lemon pasta is in your recipes" })}>
              Success
            </Button>
            <Button variant="outline" onClick={() => toast({ variant: "destructive", title: "Could not save", description: "Check your connection and try again" })}>
              Error
            </Button>
            <Button variant="outline" onClick={() => toast({ variant: "info", title: "Synced 3 events" })}>
              Info
            </Button>
          </div>
        </Specimen>
        <Specimen
          label="With an action and dismissal"
          source="ToastAction, ToastClose"
          rule="Offer at most one action, such as Undo. Every toast has a Dismiss button, and F8 moves focus into the notifications region and Esc dismisses the focused toast."
        >
          <Button
            variant="outline"
            onClick={() =>
              toast({
                title: "Chore removed",
                action: (
                  <ToastAction altText="Undo removing the chore">Undo</ToastAction>
                ),
              })
            }
          >
            Toast with Undo
          </Button>
        </Specimen>
      </div>
      <p className="text-sm text-muted-foreground">
        Toasts sit at <Code>z-[100]</Code>, above open dialogs, and get <Code>shadow-lg</Code>. They close after five seconds; hovering or focusing one pauses the timer.
      </p>
    </Section>
  );
}

export function DialogsSection() {
  return (
    <Section
      id="dialogs"
      title="Dialogs and confirmation"
      description="Dialog for a form or a choice, AlertDialog for confirming something that can't be undone. On phones both rise from the bottom as a sheet; from 640px they are centred."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Dialog"
          source="components/ui/dialog.tsx"
          rule="Always give it a title (visually hidden is fine). Radix traps focus inside, closes on Esc, and returns focus to the trigger."
        >
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Edit chore</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit chore</DialogTitle>
                <DialogDescription>Change the name or who it is assigned to.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button>Save</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Specimen>
        <Specimen
          label="Destructive confirmation"
          source="components/ui/alert-dialog.tsx"
          isNew
          rule="Name the thing and say it can't be undone. The action says what it does (Delete chore), never OK. Esc and the backdrop don't confirm; focus starts on Cancel."
        >
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">Delete chore</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Dishes</AlertDialogTitle>
                <AlertDialogDescription>This removes the chore and its history. It can't be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive">Delete chore</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Specimen>
        <Specimen
          label="Bottom sheet"
          source="components/ui/sheet.tsx, side bottom"
          rule="Use a Sheet when you want a bottom panel at every width, such as the phone More menu. Dialog already becomes one below 640px."
        >
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">Open sheet</Button>
            </SheetTrigger>
            <SheetContent side="bottom">
              <SheetHeader>
                <SheetTitle>More</SheetTitle>
                <SheetDescription>Rewards, lists and settings.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </Specimen>
      </div>
    </Section>
  );
}

export function MenusSection() {
  return (
    <Section
      id="menus"
      title="Dropdown and context menus"
      description="Lists of actions on one item. Arrow keys move, Home and End jump, a letter jumps to a matching item, Enter or Space activates, Esc closes and focus returns to the trigger."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Dropdown menu"
          source="components/ui/dropdown-menu.tsx"
          isNew
          rule="Opens from a visible button (an icon-only one needs an aria-label). Put Delete last, after a separator, as a destructive item: destructive text and an icon, never a fill."
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Chore actions">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Dishes</DropdownMenuLabel>
              <DropdownMenuItem>
                <Pencil /> Edit <DropdownMenuShortcut>E</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Copy /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuCheckboxItem checked>Show on the home screen</DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Specimen>
        <Specimen
          label="Context menu"
          source="components/ui/context-menu.tsx"
          isNew
          rule="A shortcut for pointer users, opened by right click or long press. Every action in it must also be reachable another way, such as a dropdown on the same item."
        >
          <ContextMenu>
            <ContextMenuTrigger className="flex h-24 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
              Right-click or long-press here
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem>
                <Pencil /> Edit
              </ContextMenuItem>
              <ContextMenuItem>
                <Copy /> Duplicate
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem variant="destructive">
                <Trash2 /> Delete
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        </Specimen>
      </div>
      <p className="text-sm text-muted-foreground">
        Menus get <Code>shadow-sm</Code>, <Code>rounded-md</Code> with <Code>rounded-sm</Code> items, and rows grow to 44px on touch screens. They sit at <Code>z-50</Code> so they work inside a dialog.
      </p>
    </Section>
  );
}

export function TooltipsAndPopoversSection() {
  return (
    <Section
      id="tooltips-and-popovers"
      title="Tooltips and popovers"
      description="Three ways to explain something, from lightest to most interactive. Choose by whether the content is essential and whether it needs to be touched."
    >
      <div className="grid gap-5 md:grid-cols-3">
        <Specimen
          label="Tooltip"
          source="components/ui/tooltip.tsx"
          isNew
          rule="A hover and focus label for an icon-only control. Never essential information: touch screens can't hover. It wraps its own provider, so no root setup is needed."
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Duplicate chore">
                <Copy className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Duplicate chore</TooltipContent>
          </Tooltip>
        </Specimen>
        <Specimen
          label="Popover"
          source="components/ui/popover.tsx"
          isNew
          rule="Opened by a click or tap and closed by Esc or an outside click. Use it when the content has links, fields or buttons."
        >
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <Info className="h-4 w-4" /> Points
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <PopoverHeader>
                <PopoverTitle>How points work</PopoverTitle>
                <PopoverDescription>Each chore is worth a set number of points. Spend them in Rewards.</PopoverDescription>
              </PopoverHeader>
            </PopoverContent>
          </Popover>
        </Specimen>
        <Specimen
          label="InfoTooltip"
          source="components/ui/info-tooltip.tsx"
          rule="The touch-friendly explain-this: a small button beside a label that toggles a short note on tap or focus. Use it for a form hint that must work on a tablet."
        >
          <p className="flex items-center gap-2 text-sm">
            Complexity <InfoTooltip>1 is quick and easy, 5 takes real effort.</InfoTooltip>
          </p>
        </Specimen>
      </div>
    </Section>
  );
}
