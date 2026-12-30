"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ROW_HEIGHT } from "./grid-frame";
import type { DashboardCatalogEntry } from "./dashboard-grid";

/** About how wide one column is on a computer, so that a preview looks as it will on the dashboard. */
const COLUMN_WIDTH = 260;
const PREVIEW_WIDTH = 280;

/** Every widget that isn't on the dashboard yet, shown with the household's own data. */
export function WidgetGallery({
  open,
  onOpenChange,
  available,
  renderWidget,
  onAdd,
  onClosed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  available: DashboardCatalogEntry[];
  renderWidget: (widgetDefinitionId: string) => React.ReactNode;
  onAdd: (entry: DashboardCatalogEntry) => void;
  /** Runs as the panel closes. Prevent the event's default to move the focus somewhere other than the button. */
  onClosed: (event: Event) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto" onCloseAutoFocus={onClosed}>
        <SheetHeader className="pr-10 text-left">
          <SheetTitle>Add a widget</SheetTitle>
          <SheetDescription>
            {available.length === 0 ? "Every widget is already on your dashboard" : "It goes in the first free spot"}
          </SheetDescription>
        </SheetHeader>
        <ul className="mt-6 space-y-6">
          {available.map((entry) => {
            const width = entry.defaultWidthCols * COLUMN_WIDTH;
            const height = entry.defaultHeightRows * ROW_HEIGHT;
            const scale = Math.min(0.75, PREVIEW_WIDTH / width);
            return (
              <li key={entry.id} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{entry.label}</span>
                  <Button variant="outline" size="sm" onClick={() => onAdd(entry)} aria-label={`Add ${entry.label}`}>
                    <Plus aria-hidden />
                    Add
                  </Button>
                </div>
                {/* Only a picture: inert keeps its links and buttons out of reach. */}
                <div inert aria-hidden className="overflow-hidden" style={{ width: width * scale, height: height * scale }}>
                  <div className="origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
                    {renderWidget(entry.id)}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
