import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ToastProvider, ToastViewport } from "./toast";
import { Tooltip, TooltipTrigger } from "./tooltip";

const src = (file: string) => readFileSync(join(__dirname, file), "utf8");

describe("Toast", () => {
  // Radix portals and the toast list render client-side only, so check the source wiring.
  it("renders a labelled notifications region", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <ToastViewport />
      </ToastProvider>,
    );
    expect(html).toContain("Notifications");
    expect(html).toContain('role="region"');
  });

  it("announces errors assertively and the rest politely", () => {
    const toaster = src("toaster.tsx");
    expect(toaster).toContain('props.variant === "destructive" ? "foreground" : "background"');
  });

  it("success uses the accent and error uses destructive text, not a fill", () => {
    const toast = src("toast.tsx");
    expect(toast).toContain("bg-primary-light text-primary-text");
    expect(toast).toContain("text-destructive");
    expect(toast).not.toContain("bg-destructive text-destructive-foreground");
  });

  it("has an icon per variant and a named dismiss button", () => {
    expect(src("toaster.tsx")).toMatch(/success: Check, destructive: CircleAlert, info: Info/);
    expect(src("toast.tsx")).toContain('aria-label="Dismiss"');
  });
});

describe("destructive confirmation", () => {
  it("the action takes a destructive variant and Cancel stays outline", () => {
    const s = src("alert-dialog.tsx");
    expect(s).toContain('variant?: "default" | "destructive"');
    expect(s).toContain('buttonVariants({ variant })');
    expect(s).toContain('variant: "outline"');
  });

  it("dialogs become bottom sheets on phones", () => {
    for (const file of ["dialog.tsx", "alert-dialog.tsx"]) {
      expect(src(file), file).toMatch(/inset-x-0 bottom-0/);
      expect(src(file), file).toContain("sm:top-1/2");
    }
  });
});

describe("menus, tooltip and popover follow the tokens", () => {
  it("menus use shadow-sm, never shadow-md or lg, and no wide tracking", () => {
    for (const file of ["dropdown-menu.tsx", "context-menu.tsx", "popover.tsx", "tooltip.tsx"]) {
      const s = src(file);
      expect(s, file).not.toMatch(/shadow-(md|lg|xl)/);
      expect(s, file).not.toContain("tracking-");
      expect(s, file).not.toContain("transition-all");
    }
  });

  it("destructive menu items use destructive text, not a tinted fill", () => {
    for (const file of ["dropdown-menu.tsx", "context-menu.tsx"]) {
      const s = src(file);
      expect(s, file).toContain("data-[variant=destructive]:text-destructive");
      expect(s, file).not.toContain("focus:bg-destructive");
    }
  });

  it("Tooltip works without a root provider", () => {
    expect(() =>
      renderToStaticMarkup(
        <Tooltip>
          <TooltipTrigger aria-label="Duplicate">x</TooltipTrigger>
        </Tooltip>,
      ),
    ).not.toThrow();
  });
});
