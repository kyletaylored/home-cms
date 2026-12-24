"use client";

import { Check, CircleAlert, Info } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";

const ICONS = { success: Check, destructive: CircleAlert, info: Info, default: Info } as const;

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, action, ...props }) => {
        const Icon = ICONS[props.variant ?? "default"];
        return (
        // Errors announce assertively (foreground); everything else politely (background).
        <Toast key={id} type={props.variant === "destructive" ? "foreground" : "background"} {...props}>
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="grid min-w-0 flex-1 gap-1">
            {title && <ToastTitle>{title}</ToastTitle>}
            {description && <ToastDescription>{description}</ToastDescription>}
          </div>
          {action}
          <ToastClose />
        </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}
