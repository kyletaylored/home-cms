"use client";

import { Trash2 } from "lucide-react";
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
import { Button } from "@/components/ui/button";

/**
 * An icon button that asks before something is deleted. The title names the thing, the description says
 * what goes with it and that it can't be undone, and the action says what it does ("Delete chore").
 * Focus starts on Cancel. See DESIGN.md, confirmation flows.
 */
export function ConfirmDelete({
  name,
  title,
  description,
  actionLabel,
  triggerLabel,
  trigger,
  onConfirm,
  className,
}: {
  /** What is being deleted, for the trigger's accessible name: "Delete Dishes". */
  name: string;
  title: string;
  description: string;
  /** The confirm button, for example "Delete chore". */
  actionLabel: string;
  /** Overrides the trigger's accessible name when the verb isn't Delete (for example "Remove Sam"). */
  triggerLabel?: string;
  /** Custom trigger button, for example a text button instead of the default trash icon button. */
  trigger?: React.ReactNode;
  onConfirm: () => void;
  className?: string;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon" className={className}>
            <Trash2 className="h-4 w-4" />
            <span className="sr-only">{triggerLabel ?? `Delete ${name}`}</span>
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
