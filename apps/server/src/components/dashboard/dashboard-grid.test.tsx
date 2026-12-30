import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardGrid } from "./dashboard-grid";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const baseProps = {
  widgets: [],
  catalog: [
    { id: "clock", label: "Clock", defaultWidthCols: 1, defaultHeightRows: 1 },
    { id: "weather", label: "Weather", defaultWidthCols: 1, defaultHeightRows: 1 },
  ],
  calendarItems: [],
  overdueTasks: [],
  monthItems: null,
  today: "2026-12-24",
  choreBoard: [],
  forecast: null,
  members: [],
  balances: [],
  lists: [],
  birthdays: [],
  poll: null,
  nutrition: [],
  viewer: { memberId: null, onlySelf: false },
  timeZone: "UTC",
};

describe("DashboardGrid", () => {
  it("shows Edit widgets outside kiosk mode", () => {
    const html = renderToStaticMarkup(<DashboardGrid {...baseProps} />);
    expect(html).toContain("Edit widgets");
  });

  it("hides Edit widgets and remove buttons in kiosk mode", () => {
    const html = renderToStaticMarkup(<DashboardGrid {...baseProps} isKiosk />);
    expect(html).not.toContain("Edit widgets");
    expect(html).not.toContain("Add widget");
    expect(html).not.toContain("Remove ");
  });

  it("renders widget cards with pinned headers and inner scrollable bodies", () => {
    const html = renderToStaticMarkup(<DashboardGrid {...baseProps} />);
    expect(html).toContain("flex h-full flex-col overflow-hidden");
    expect(html).toContain("shrink-0 pb-2");
    expect(html).toContain("min-h-0 flex-1");
    expect(html).toContain("overflow-y-auto");
  });
});
