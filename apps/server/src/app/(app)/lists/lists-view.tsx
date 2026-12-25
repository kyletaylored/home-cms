"use client";

import { useState } from "react";
import { Plus, Pencil, ClipboardList, X } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/empty-state";
import { StarterPacksDialog } from "@/components/starter-packs-dialog";
import { useToast } from "@/components/ui/use-toast";
import type { List, ListItem } from "@/lib/db/schema";

type ListWithItems = List & { items: ListItem[] };

const EMPTY_DRAFT = { name: "", icon: "" };

export function ListsView({ lists: serverLists }: { lists: ListWithItems[] }) {
  const { toast } = useToast();
  // A local copy updated from each mutation's API response, so the page repaints without router.refresh()
  // (which under load sometimes fetched the new payload but didn't re-render: QA finding 20). Not calling
  // refresh also avoids a stale in-flight payload overwriting a newer local change. A new server payload
  // (navigation, another component's refresh) still replaces the copy.
  const [lists, setLists] = useState(serverLists);
  const [seenServerLists, setSeenServerLists] = useState(serverLists);
  if (serverLists !== seenServerLists) {
    setSeenServerLists(serverLists);
    setLists(serverLists);
  }
  const updateList = (listId: string, fn: (list: ListWithItems) => ListWithItems) =>
    setLists((current) => current.map((list) => (list.id === listId ? fn(list) : list)));
  const failed = (title: string) => toast({ title, variant: "destructive" });
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState(EMPTY_DRAFT);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [itemDrafts, setItemDrafts] = useState<Record<string, string>>({});

  function openEdit(list: ListWithItems) {
    setEditDraft({ name: list.name, icon: list.icon ?? "" });
    setEditError(null);
    setEditingListId(list.id);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    const targetId = editingListId;
    if (!targetId || !editDraft.name.trim()) return;
    setSaving(true);
    setEditError(null);
    try {
      const iconValue = editDraft.icon.trim();
      const res = await send(`/api/lists/${targetId}`, {
        method: "PATCH",
        headers: json,
        body: JSON.stringify({
          name: editDraft.name.trim(),
          ...(iconValue ? { icon: iconValue } : {}),
        }),
      });
      if (!res?.ok) {
        const errBody = res ? await res.json().catch(() => null) : null;
        setEditError(errBody?.error?.message ?? "Failed to update list");
        return;
      }
      const body = (await res.json().catch(() => null)) as { data?: List } | null;
      if (!body?.data) {
        setEditError("Failed to update list");
        return;
      }
      const updated = body.data;
      updateList(targetId, (list) => ({ ...list, name: updated.name, icon: updated.icon }));
      setEditingListId((current) => (current === targetId ? null : current));
    } finally {
      setSaving(false);
    }
  }

  /** fetch that resolves to null on a network error instead of throwing. */
  async function send(url: string, init: RequestInit): Promise<Response | null> {
    try {
      return await fetch(url, init);
    } catch {
      return null;
    }
  }
  const json = { "Content-Type": "application/json" };

  async function createList() {
    if (!draft.name.trim()) return;
    setSaving(true);
    try {
      const res = await send("/api/lists", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ name: draft.name, icon: draft.icon || undefined }),
      });
      if (!res?.ok) return failed("Failed to create list");
      // The POST response omits `active` and `createdAt`; fill them so the local row has the full shape.
      const { data } = (await res.json()) as { data: Omit<ListWithItems, "active" | "createdAt"> };
      setLists((current) => [...current, { active: 1, createdAt: new Date().toISOString(), ...data }]);
      setAdding(false);
      setDraft(EMPTY_DRAFT);
    } finally {
      setSaving(false);
    }
  }

  async function reloadLists() {
    const res = await send("/api/lists", { cache: "no-store" });
    if (!res?.ok) {
      failed("Failed to load the new lists");
      return;
    }
    setLists(((await res.json()) as { data: ListWithItems[] }).data);
  }

  async function deleteList(id: string) {
    const res = await send(`/api/lists/${id}`, { method: "DELETE" });
    // 404: already deleted elsewhere, which is the end state the user wanted.
    if (!res || (!res.ok && res.status !== 404)) return failed("Failed to delete list");
    setLists((current) => current.filter((list) => list.id !== id));
  }

  async function addItem(listId: string) {
    const label = itemDrafts[listId]?.trim();
    if (!label) return;
    const res = await send(`/api/lists/${listId}/items`, {
      method: "POST",
      headers: json,
      body: JSON.stringify({ label }),
    });
    if (!res?.ok) return failed("Failed to add item");
    // The POST response omits `checked` and `createdAt`; a new item starts unchecked.
    const { data } = (await res.json()) as { data: Omit<ListItem, "checked" | "createdAt"> };
    const item: ListItem = { checked: 0, createdAt: new Date().toISOString(), ...data };
    updateList(listId, (list) => ({ ...list, items: [...list.items, item] }));
    setItemDrafts((d) => ({ ...d, [listId]: "" }));
  }

  async function toggleItem(listId: string, item: ListItem) {
    const res = await send(`/api/lists/${listId}/items/${item.id}`, {
      method: "PATCH",
      headers: json,
      body: JSON.stringify({ checked: item.checked ? 0 : 1 }),
    });
    if (!res?.ok) return failed("Failed to update item");
    const { data } = (await res.json()) as { data: ListItem };
    updateList(listId, (list) => ({ ...list, items: list.items.map((i) => (i.id === data.id ? data : i)) }));
  }

  async function removeItem(listId: string, itemId: string) {
    const res = await send(`/api/lists/${listId}/items/${itemId}`, { method: "DELETE" });
    if (!res || (!res.ok && res.status !== 404)) return failed("Failed to remove item");
    updateList(listId, (list) => ({ ...list, items: list.items.filter((i) => i.id !== itemId) }));
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <StarterPacksDialog kind="lists" existingNames={lists.map((l) => l.name)} onAdded={reloadLists} />
        <Button onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" />
          New list
        </Button>
      </div>

      {lists.length === 0 ? (
        <EmptyState
          variant="first-use"
          title="No lists yet"
          description="Add a pack to start with a ready-made set, or create a list"
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {lists.map((list) => {
            const sortedItems = list.items.slice().sort((a, b) => a.sortOrder - b.sortOrder);
            const doneCount = sortedItems.filter((i) => i.checked === 1).length;
            const pct = sortedItems.length > 0 ? (doneCount / sortedItems.length) * 100 : 0;
            return (
              <div key={list.id} data-testid="list-card" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-6">
                <div className="flex items-start justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-xl" aria-hidden>
                    {list.icon ?? <ClipboardList className="h-5 w-5 text-muted-foreground" />}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(list)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                      <span className="sr-only">Edit {list.name}</span>
                    </Button>
                    <ConfirmDelete
                      className="h-8 w-8"
                      name={list.name}
                      title={`Delete ${list.name}`}
                      description={
                        sortedItems.length > 0
                          ? `This deletes the list and its ${sortedItems.length} ${sortedItems.length === 1 ? "item" : "items"}. It can't be undone.`
                          : "This deletes the list. It can't be undone."
                      }
                      actionLabel="Delete list"
                      onConfirm={() => deleteList(list.id)}
                    />
                  </div>
                </div>
                <p className="text-base font-medium">{list.name}</p>
                <p className="text-sm tabular-nums text-muted-foreground">
                  {doneCount} / {sortedItems.length} done
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
                </div>

                <ul className="space-y-1.5">
                  {sortedItems.map((item) => (
                    <li key={item.id} className="flex min-h-(--touch-target) items-center gap-2 pointer-coarse:gap-4 pointer-coarse:pl-3 kiosk:gap-5 kiosk:pl-4">
                      <Checkbox
                        checked={item.checked === 1}
                        onCheckedChange={() => toggleItem(list.id, item)}
                        aria-label={`Mark ${item.label} as ${item.checked ? "not done" : "done"}`}
                      />
                      <span className={`flex-1 text-sm ${item.checked ? "text-muted-foreground line-through" : ""}`}>
                        {item.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(list.id, item.id)}
                        className="flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md p-1 text-muted-foreground transition-colors hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Remove ${item.label}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                  {sortedItems.length === 0 && <li className="text-xs text-muted-foreground">No items yet</li>}
                </ul>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add item"
                    value={itemDrafts[list.id] ?? ""}
                    onChange={(e) => setItemDrafts((d) => ({ ...d, [list.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") addItem(list.id);
                    }}
                    className="h-8"
                  />
                  <Button size="sm" variant="outline" onClick={() => addItem(list.id)}>
                    Add
                  </Button>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/50 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="h-5 w-5" />
            New list
          </button>
        </div>
      )}

      <Dialog open={editingListId !== null} onOpenChange={(open) => !open && setEditingListId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit list</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            {editError && (
              <Alert variant="error" title="Could not update list">
                {editError}
              </Alert>
            )}
            <Field label="Name" required>
              {(control) => (
                <Input
                  {...control}
                  value={editDraft.name}
                  onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                  required
                />
              )}
            </Field>
            <Field label="Icon (optional)">
              {(control) => (
                <Input
                  {...control}
                  placeholder="🧳"
                  className="w-20"
                  value={editDraft.icon}
                  onChange={(e) => setEditDraft((d) => ({ ...d, icon: e.target.value }))}
                />
              )}
            </Field>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditingListId(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving} disabled={!editDraft.name.trim()}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New list</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Name
              <Input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            </label>
            <label className="block text-sm">
              Icon (optional)
              <Input
                placeholder="🧳"
                className="w-20"
                value={draft.icon}
                onChange={(e) => setDraft((d) => ({ ...d, icon: e.target.value }))}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={createList} disabled={saving || !draft.name.trim()}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
