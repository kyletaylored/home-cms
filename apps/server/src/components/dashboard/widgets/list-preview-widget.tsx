"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { getActiveListsWithItems } from "@/lib/lists/getListsWithItems";
import { useIsPairedScreen } from "@/components/screen-mode";
import { WidgetLink } from "../widget-link";

type ListWithItems = Awaited<ReturnType<typeof getActiveListsWithItems>>[number];

// First real use of dashboard_layout_widgets.configJson — { listId }, set
// via a picker shown right here rather than at add-time, so the widget
// catalog entry stays generic ("List") and every list is a valid choice.
// Checking an item off calls the same PATCH /api/lists/[id]/items/[itemId]
// route the Lists page itself uses (lists-view.tsx) — real interactivity,
// not a read-only preview.
export function ListPreviewWidget({
  widgetId,
  configJson,
  lists,
}: {
  widgetId: string;
  configJson: string | null;
  lists: ListWithItems[];
}) {
  const router = useRouter();
  const isScreen = useIsPairedScreen();
  const configuredListId = configJson ? (JSON.parse(configJson) as { listId?: string }).listId ?? null : null;
  const [pendingListId, setPendingListId] = useState<string | null>(null);
  const [checkedOverrides, setCheckedOverrides] = useState<Record<string, boolean>>({});
  // New server data (KeepFresh) includes these taps, and may include someone else's since. If a tap came too late for
  // it, KeepFresh refreshes once more.
  const [seenLists, setSeenLists] = useState(lists);
  if (lists !== seenLists) {
    setSeenLists(lists);
    setCheckedOverrides({});
  }

  async function chooseList(listId: string) {
    setPendingListId(listId);
    await fetch(`/api/dashboard/layout/widgets/${encodeURIComponent(widgetId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ configJson: JSON.stringify({ listId }) }),
    }).catch(() => {});
    router.refresh(); // so the choice is still there after opening and closing the editor
  }

  async function toggleItem(listId: string, itemId: string, checked: boolean) {
    setCheckedOverrides((prev) => ({ ...prev, [itemId]: !checked }));
    await fetch(`/api/lists/${listId}/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checked: checked ? 0 : 1 }),
    }).catch(() => {});
  }

  const effectiveListId = pendingListId ?? configuredListId;
  const list = lists.find((l) => l.id === effectiveListId);

  if (!effectiveListId || !list) {
    return (
      <Card className="flex h-full flex-col overflow-hidden">
        <CardHeader className="shrink-0 pb-2">
          <CardTitle>List</CardTitle>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {isScreen ? (
            <p className="text-sm text-muted-foreground">Choose a list for this widget on another device</p>
          ) : lists.length === 0 ? (
            <p className="text-sm text-muted-foreground">No lists yet. Create one on the Lists page</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Choose a list to show here</p>
              <div className="flex flex-col gap-1">
                {lists.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => chooseList(l.id)}
                    className="min-h-(--touch-target) rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary"
                  >
                    {l.icon ? `${l.icon} ` : ""}
                    {l.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle>
          {list.icon ? `${list.icon} ` : ""}
          {list.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {list.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">This list is empty</p>
        ) : (
          <ul className="space-y-1.5">
            {list.items.map((item) => {
              const checked = checkedOverrides[item.id] ?? item.checked === 1;
              return (
                <li key={item.id} className="flex min-h-12 items-center gap-3 rounded-md bg-background px-2.5 text-base font-medium">
                  <Checkbox
                    size="lg"
                    checked={checked}
                    onCheckedChange={() => toggleItem(list.id, item.id, checked)}
                    aria-label={`Mark ${item.label} as ${checked ? "not done" : "done"}`}
                  />
                  <span className={`min-w-0 break-words ${checked ? "font-normal text-muted-foreground line-through" : ""}`}>
                    {item.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <WidgetLink href="/lists">
          Open lists
        </WidgetLink>
      </CardContent>
    </Card>
  );
}
