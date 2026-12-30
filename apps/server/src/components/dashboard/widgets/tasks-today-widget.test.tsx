import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { UnifiedCalendarItem } from "@home-cms/shared";
import { TasksTodayWidget } from "./tasks-today-widget";

const members = [
  { id: "m1", name: "Alex", avatarColor: "#2563eb" },
  { id: "m2", name: "Sam", avatarColor: null },
];

const today = "2026-12-24";

describe("TasksTodayWidget", () => {
  it("renders the EmptyState when no tasks are due", () => {
    const html = renderToStaticMarkup(<TasksTodayWidget items={[]} today={today} members={members} />);
    expect(html).toContain("No tasks due today");
    expect(html).toContain('data-variant="all-done"');
    expect(html).toContain("Open calendar");
  });

  it("uses a bounded flex column with a pinned header and scrollable body", () => {
    const html = renderToStaticMarkup(<TasksTodayWidget items={[]} today={today} members={members} />);
    expect(html).toContain("flex h-full flex-col overflow-hidden");
    expect(html).toContain("shrink-0");
    expect(html).toContain("min-h-0 flex-1");
    expect(html).toContain("overflow-y-auto");
  });

  it("renders interactive checkboxes, due status cues, completed styling, and member dot with name", () => {
    const items: UnifiedCalendarItem[] = [
      {
        kind: "task",
        id: "t1",
        title: "Buy milk",
        date: today,
        completed: false,
        memberId: "m1",
      },
      {
        kind: "task",
        id: "t2",
        title: "Send permission slip",
        date: "2026-12-23",
        completed: false,
        memberId: "m2",
      },
      {
        kind: "task",
        id: "t3",
        title: "Water plants",
        date: today,
        completed: true,
        memberId: null,
      },
    ];

    const html = renderToStaticMarkup(<TasksTodayWidget items={items} today={today} members={members} />);

    // Quiet tabular-nums completion count in header
    expect(html).toContain("1 of 3 done");

    // Interactive checkboxes with accessible labels
    expect(html).toContain('role="checkbox"');
    expect(html).toContain('aria-label="Mark Buy milk as done"');
    expect(html).toContain('aria-label="Mark Send permission slip as done"');
    expect(html).toContain('aria-label="Mark Water plants as not done"');

    // The checkbox's tap area (44px / 56px kiosk via CSS var)
    expect(html).toContain("after:size-(--touch-target)");

    // Due-date meta with text cues
    expect(html).toContain("Due today");
    expect(html).toContain("Overdue");

    // Completed task is muted with line-through
    expect(html).toContain("line-through");
    expect(html).toContain("text-muted-foreground");

    // Avatar, name and fill of whoever it belongs to
    expect(html).toContain("Alex");
    expect(html).toContain("background-color:#2563eb");
    expect(html).toContain("--member:#2563eb");
    expect(html).toContain("Sam");
  });
});
