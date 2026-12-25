"use client";

import { useState } from "react";
import { Plus, Pencil, ChevronDown, ChevronUp, ArrowUp, ArrowDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { EmptyState } from "@/components/empty-state";
import { StarterPacksDialog } from "@/components/starter-packs-dialog";
import {
  CHORE_RECURRENCES,
  CHORE_ROTATION_MODES,
  DEFAULT_MEMBER_COLOR,
  type ChoreRecurrence,
  type ChoreRotationMode,
} from "@home-cms/shared";

const ROTATION_MODE_LABELS: Record<ChoreRotationMode, string> = {
  none: "Off",
  per_completion: "After each completion",
  weekly: "Each week",
};
import { cn } from "@/lib/utils";
import { formatCents, formatPoints, currencySymbol } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import { IconPicker } from "@/components/ui/icon-picker";
import type { Chore, FamilyMember } from "@/lib/db/schema";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function WeekdayPicker({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  return (
    <div className="flex gap-1.5" role="group" aria-label="Days of the week">
      {WEEKDAY_LABELS.map((label, day) => {
        const active = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={active}
            onClick={() =>
              onChange(active ? value.filter((d) => d !== day) : [...value, day].sort())
            }
            className={cn(
              "flex h-10 w-10 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-full border text-xs font-medium transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-transparent text-muted-foreground hover:bg-secondary",
            )}
          >
            {label[0]}
          </button>
        );
      })}
    </div>
  );
}

interface AssignmentRow {
  id: string;
  memberId: string;
  recurrence: string;
  recurrenceDays: number[] | null;
  turnOrder?: number;
  active: number;
}
interface ChoreWithAssignments extends Chore {
  assignments: AssignmentRow[];
}

const EMPTY_CHORE_DRAFT = { name: "", icon: "", pointsValue: "", currencyValueCents: "" };

function assignedSummary(assignments: AssignmentRow[], members: FamilyMember[]): string {
  if (assignments.length === 0) return "Anyone";
  return assignments
    .map((a) => members.find((m) => m.id === a.memberId)?.name ?? "Unknown")
    .join(", ");
}

export function ManageChoresSection({
  chores,
  members,
}: {
  chores: ChoreWithAssignments[];
  members: FamilyMember[];
}) {
  const refresh = useReliableRefresh(chores);
  const { toast } = useToast();
  const { currency } = useUnits();
  const [adding, setAdding] = useState(false);
  const [editingChoreId, setEditingChoreId] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY_CHORE_DRAFT);
  const [saving, setSaving] = useState(false);
  const [expandedChoreId, setExpandedChoreId] = useState<string | null>(null);
  const [assignDraft, setAssignDraft] = useState<{
    memberId: string;
    recurrence: ChoreRecurrence;
    recurrenceDays: number[];
  }>({ memberId: "", recurrence: "daily", recurrenceDays: [] });

  const editingChore = chores.find((c) => c.id === editingChoreId) ?? null;

  function openAdd() {
    setDraft(EMPTY_CHORE_DRAFT);
    setEditingChoreId(null);
    setAdding(true);
  }

  function openEdit(chore: Chore) {
    setDraft({
      name: chore.name,
      icon: chore.icon ?? "",
      pointsValue: chore.pointsValue != null ? String(chore.pointsValue) : "",
      currencyValueCents: chore.currencyValueCents != null ? String(chore.currencyValueCents / 100) : "",
    });
    setEditingChoreId(chore.id);
    setAdding(true);
  }

  async function saveChore() {
    const pointsValue = draft.pointsValue.trim() ? Number(draft.pointsValue) : undefined;
    const currencyValueCents = draft.currencyValueCents.trim()
      ? Math.round(Number(draft.currencyValueCents) * 100)
      : undefined;
    if (!draft.name.trim() || (pointsValue == null && currencyValueCents == null)) {
      toast({ title: "Give the chore a name and at least one reward value", variant: "destructive" });
      return;
    }
    setSaving(true);
    const url = editingChoreId ? `/api/chores/${editingChoreId}` : "/api/chores";
    const res = await fetch(url, {
      method: editingChoreId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: draft.name, icon: draft.icon || undefined, pointsValue, currencyValueCents }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: `Failed to ${editingChoreId ? "save" : "create"} chore`, variant: "destructive" });
      return;
    }
    setAdding(false);
    setEditingChoreId(null);
    setDraft(EMPTY_CHORE_DRAFT);
    refresh();
  }

  async function deleteChore(choreId: string) {
    const res = await fetch(`/api/chores/${choreId}`, { method: "DELETE" });
    if (!res.ok) {
      toast({ title: "Failed to delete chore", variant: "destructive" });
      return;
    }
    refresh();
  }

  async function addAssignment(choreId: string) {
    if (!assignDraft.memberId) return;
    setSaving(true);
    const res = await fetch(`/api/chores/${choreId}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberId: assignDraft.memberId,
        recurrence: assignDraft.recurrence,
        recurrenceDays: assignDraft.recurrence === "weekly" ? assignDraft.recurrenceDays : undefined,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to assign chore", variant: "destructive" });
      return;
    }
    setAssignDraft({ memberId: "", recurrence: "daily", recurrenceDays: [] });
    refresh();
  }

  async function removeAssignment(choreId: string, assignmentId: string) {
    const res = await fetch(`/api/chores/${choreId}/assignments/${assignmentId}`, { method: "DELETE" });
    if (!res.ok) {
      toast({ title: "Failed to remove assignment", variant: "destructive" });
      return;
    }
    refresh();
  }

  async function updateRotationMode(choreId: string, rotationMode: ChoreRotationMode) {
    setSaving(true);
    const res = await fetch(`/api/chores/${choreId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rotationMode }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to update rotation setting", variant: "destructive" });
      return;
    }
    refresh();
  }

  async function moveAssignment(chore: ChoreWithAssignments, index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= chore.assignments.length) return;
    const reordered = chore.assignments.slice();
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved!);

    setSaving(true);
    const results = await Promise.all(
      reordered.map((assignment, idx) =>
        fetch(`/api/chores/${chore.id}/assignments/${assignment.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ turnOrder: idx }),
        }),
      ),
    );
    setSaving(false);
    if (results.some((r) => !r.ok)) {
      toast({ title: "Failed to reorder turns", variant: "destructive" });
      return;
    }
    refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <StarterPacksDialog kind="chores" existingNames={chores.map((c) => c.name)} onAdded={refresh} />
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add chore
        </Button>
      </div>

      {chores.length === 0 && (
        <EmptyState
          variant="first-use"
          title="No chores yet"
          description="Add a pack to start with a ready-made set, or add chores one at a time"
        />
      )}

      <div className="space-y-3">
        {chores.map((chore) => {
          const expanded = expandedChoreId === chore.id;
          return (
            <div
              key={chore.id}
              className={cn("rounded-xl border border-border bg-card", chore.active ? undefined : "opacity-60")}
            >
              <div className="flex items-center gap-2 p-3 sm:gap-4 sm:p-4">
                <button
                  type="button"
                  onClick={() => setExpandedChoreId(expanded ? null : chore.id)}
                  className="flex min-h-(--touch-target) min-w-0 flex-1 items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-xl sm:h-12 sm:w-12">
                    {chore.icon ?? "🧹"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-medium">{chore.name}</p>
                    <p className="mt-1 truncate text-sm tabular-nums text-muted-foreground">
                      {[
                        chore.pointsValue != null ? `${formatPoints(chore.pointsValue)} pts` : null,
                        chore.currencyValueCents != null
                          ? formatCents(chore.currencyValueCents, currency)
                          : null,
                        assignedSummary(chore.assignments, members),
                        chore.rotationMode && chore.rotationMode !== "none" && chore.assignments.length >= 2
                          ? `Taking turns (${ROTATION_MODE_LABELS[chore.rotationMode as ChoreRotationMode].toLowerCase()})`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center">
                  <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => openEdit(chore)}>
                    <Pencil className="h-4 w-4" />
                    <span className="sr-only">Edit {chore.name}</span>
                  </Button>
                  <ConfirmDelete
                    className="h-10 w-10"
                    name={chore.name}
                    title={`Delete ${chore.name}`}
                    description="This removes the chore, its assignments and its history. It can't be undone."
                    actionLabel="Delete chore"
                    onConfirm={() => deleteChore(chore.id)}
                  />
                  <button
                    type="button"
                    onClick={() => setExpandedChoreId(expanded ? null : chore.id)}
                    className="flex h-10 w-10 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={expanded ? "Collapse" : "Expand"}
                  >
                    {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {expanded && (
                <div className="animate-fade-slide space-y-4 border-t border-border bg-secondary/40 p-4">
                  {chore.assignments.length > 0 && (
                    <ul className="space-y-1.5">
                      {chore.assignments.map((assignment, idx) => {
                        const member = members.find((m) => m.id === assignment.memberId);
                        const canReorder = chore.assignments.length >= 2;
                        return (
                          <li key={assignment.id} className="flex items-center justify-between gap-2 text-sm">
                            <span className="min-w-0 truncate">
                              {canReorder ? `${idx + 1}. ` : ""}
                              {member?.name ?? "Unknown"} — {assignment.recurrence}
                              {assignment.recurrence === "weekly" && assignment.recurrenceDays
                                ? ` (${assignment.recurrenceDays.map((d) => WEEKDAY_LABELS[d]).join(", ")})`
                                : ""}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              {canReorder && (
                                <>
                                  <button
                                    type="button"
                                    disabled={saving || idx === 0}
                                    onClick={() => void moveAssignment(chore, idx, -1)}
                                    aria-label={`Move ${member?.name ?? "member"} up`}
                                    className="flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40"
                                  >
                                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={saving || idx === chore.assignments.length - 1}
                                    onClick={() => void moveAssignment(chore, idx, 1)}
                                    aria-label={`Move ${member?.name ?? "member"} down`}
                                    className="flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40"
                                  >
                                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                className="min-h-(--touch-target) min-w-(--touch-target) text-xs text-muted-foreground hover:text-destructive"
                                onClick={() => removeAssignment(chore.id, assignment.id)}
                              >
                                Remove
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {chore.assignments.length >= 2 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2">
                      <span className="text-sm font-medium">Take turns</span>
                      <Select
                        value={(chore.rotationMode ?? "none") as ChoreRotationMode}
                        disabled={saving}
                        onValueChange={(value) =>
                          void updateRotationMode(chore.id, value as ChoreRotationMode)
                        }
                      >
                        <SelectTrigger className="min-h-(--touch-target) w-52">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CHORE_ROTATION_MODES.map((mode) => (
                            <SelectItem key={mode} value={mode}>
                              {ROTATION_MODE_LABELS[mode]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-3">
                    <p className="text-sm font-medium text-muted-foreground">
                      Assign to someone
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {members.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => setAssignDraft((d) => ({ ...d, memberId: member.id }))}
                          className={cn(
                            "flex min-h-(--touch-target) items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-secondary",
                            assignDraft.memberId === member.id
                              ? "border-primary bg-secondary ring-1 ring-primary"
                              : "border-border",
                          )}
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                            aria-hidden
                          />
                          {member.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-3">
                      <Select
                        value={assignDraft.recurrence}
                        onValueChange={(value) =>
                          setAssignDraft((d) => ({ ...d, recurrence: value as ChoreRecurrence }))
                        }
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CHORE_RECURRENCES.map((r) => (
                            <SelectItem key={r} value={r}>
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {assignDraft.recurrence === "weekly" && (
                        <WeekdayPicker
                          value={assignDraft.recurrenceDays}
                          onChange={(days) => setAssignDraft((d) => ({ ...d, recurrenceDays: days }))}
                        />
                      )}
                      <Button
                        size="sm"
                        disabled={saving || !assignDraft.memberId}
                        onClick={() => addAssignment(chore.id)}
                      >
                        Add
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Dialog
        open={adding}
        onOpenChange={(open) => {
          setAdding(open);
          if (!open) setEditingChoreId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingChore ? `Edit ${editingChore.name}` : "Add chore"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Name
              <Input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            </label>
            <label className="block text-sm">
              Icon (optional)
              <IconPicker
                value={draft.icon || null}
                onChange={(icon) => setDraft((d) => ({ ...d, icon }))}
                placeholder="🧹"
              />
            </label>
            <div className="flex gap-3">
              <label className="block text-sm">
                Points
                <Input
                  type="number"
                  min={0}
                  value={draft.pointsValue}
                  onChange={(e) => setDraft((d) => ({ ...d, pointsValue: e.target.value }))}
                />
              </label>
              <label className="block text-sm">
                Cash
                <div className="relative mt-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                    {currencySymbol(currency)}
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="0.00"
                    className="pl-6"
                    value={draft.currencyValueCents}
                    onChange={(e) => setDraft((d) => ({ ...d, currencyValueCents: e.target.value }))}
                  />
                </div>
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={saveChore} disabled={saving}>
              {saving ? "Saving..." : editingChore ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
