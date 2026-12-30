"use client";

import { useCallback, useState } from "react";
import type { LayoutItem } from "react-grid-layout";
import { DASHBOARD_COLUMNS } from "@home-cms/shared";
import type { Arrangement } from "@/lib/dashboard/arrange";

export const ROW_HEIGHT = 164;

/** Text grows on big screens (globals.css), so the rows grow with it. Only called once the grid has a width. */
const rootScale = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;

export const gridConfig = () => ({
  cols: DASHBOARD_COLUMNS,
  rowHeight: ROW_HEIGHT * rootScale(),
  margin: [16, 16] as const,
  containerPadding: [0, 0] as const,
});

export const toGridLayout = (widgets: Arrangement): LayoutItem[] =>
  widgets.map(({ widgetDefinitionId, x, y, w, h }) => ({ i: widgetDefinitionId, x, y, w, h }));

/** Measures whichever element has the ref now: the grid comes and goes with the editor and on phones. */
export function useContainerWidth() {
  const [width, setWidth] = useState(0);
  const ref = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}
