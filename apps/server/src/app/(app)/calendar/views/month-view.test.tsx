import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MonthView } from "./month-view";

describe("MonthView", () => {
  it("renders a narrow-viewport scroll cue above the 7-column grid", () => {
    const html = renderToStaticMarkup(
      <MonthView
        anchorDate="2026-12-14"
        items={[]}
        members={[]}
        today="2026-12-14"
        onSelectDate={() => {}}
      />,
    );
    expect(html).toContain("Scroll sideways to see all 7 days");
    expect(html).toContain("sm:hidden");
  });
});
