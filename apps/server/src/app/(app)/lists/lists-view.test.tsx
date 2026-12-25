import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/components/ui/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { ListFormDialog } from "./lists-view";

describe("ListFormDialog", () => {
  it("renders the live preview fallback, IconPicker trigger, Name input, and touch-target classes", () => {
    const html = renderToStaticMarkup(
      <ListFormDialog
        open
        onOpenChange={vi.fn()}
        title="New list"
        submitLabel="Create"
        errorTitle="Could not create list"
        error={null}
        draft={{ name: "", icon: "" }}
        onDraftChange={vi.fn()}
        saving={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(html).toContain("New list");
    expect(html).toContain('data-testid="list-preview"');
    expect(html).toContain("Untitled list");
    expect(html).toContain("Default list icon");
    expect(html).toContain('aria-label="Choose an icon"');
    expect(html).toContain("Name");
    expect(html).toContain('placeholder="e.g. Groceries, Packing, Weekend projects"');
    expect(html).toContain("<form");
    expect(html).toContain("min-h-(--touch-target)");
    expect(html).toContain("min-w-(--touch-target)");
    expect(html).toContain("Cancel");
    expect(html).toContain("Create");
  });

  it("renders the chosen icon and live title in the preview card", () => {
    const html = renderToStaticMarkup(
      <ListFormDialog
        open
        onOpenChange={vi.fn()}
        title="Edit list"
        submitLabel="Save"
        errorTitle="Could not update list"
        error={null}
        draft={{ name: "Packing", icon: "🧳" }}
        onDraftChange={vi.fn()}
        saving={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(html).toContain("Edit list");
    expect(html).toContain("Packing");
    expect(html).toContain("🧳");
    expect(html).toContain("Custom icon");
    expect(html).not.toContain("Untitled list");
    expect(html).toContain("Save");
  });
});
