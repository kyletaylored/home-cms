"use client";

import { useState } from "react";
import { Plus, Pencil, ListPlus, ChevronDown, ChevronUp } from "lucide-react";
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
import { CHORE_PACKS } from "@/lib/chores/chorePacks";
import { CHORE_RECURRENCES, DEFAULT_MEMBER_COLOR, type ChoreRecurrence } from "@home-cms/shared";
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
  const [templateOpen, setTemplateOpen] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState<Set<string>>(new Set());
  const [importingTemplates, setImportingTemplates] = useState(false);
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

  function toggleTemplate(key: string) {
    setSelectedTemplates((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function importSelectedTemplates() {
    const existingNames = new Set(chores.map((c) => c.name.trim().toLowerCase()));
    const toCreate = CHORE_PACKS.flatMap((pack) =>
      pack.chores
        .filter((item) => selectedTemplates.has(`${pack.id}:${item.name}`))
        .filter((item) => !existingNames.has(item.name.trim().toLowerCase())),
    );
    if (toCreate.length === 0) {
      setTemplateOpen(false);
      setSelectedTemplates(new Set());
      return;
    }
    setImportingTemplates(true);
    await Promise.all(
      toCreate.map((item) =>
        fetch("/api/chores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: item.name, icon: item.icon, pointsValue: item.pointsValue }),
        }),
      ),
    );
    setImportingTemplates(false);
    setTemplateOpen(false);
    setSelectedTemplates(new Set());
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

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => setTemplateOpen(true)}>
          <ListPlus className="h-4 w-4" />
          Add from template
        </Button>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add chore
        </Button>
      </div>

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
                      {chore.assignments.map((assignment) => {
                        const member = members.find((m) => m.id === assignment.memberId);
                        return (
                          <li key={assignment.id} className="flex items-center justify-between text-sm">
                            <span>
                              {member?.name ?? "Unknown"} — {assignment.recurrence}
                              {assignment.recurrence === "weekly" && assignment.recurrenceDays
                                ? ` (${assignment.recurrenceDays.map((d) => WEEKDAY_LABELS[d]).join(", ")})`
                                : ""}
                            </span>
                            <button
                              type="button"
                              className="min-h-(--touch-target) min-w-(--touch-target) text-xs text-muted-foreground hover:text-destructive"
                              onClick={() => removeAssignment(chore.id, assignment.id)}
                            >
                              Remove
                            </button>
                          </li>
                        );
                      })}
                    </ul>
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

      <Dialog
        open={templateOpen}
        onOpenChange={(open) => {
          setTemplateOpen(open);
          if (!open) setSelectedTemplates(new Set());
        }}
      >
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add from template</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {CHORE_PACKS.map((pack) => (
              <div key={pack.id}>
                <p className="mb-2 text-sm font-medium">{pack.label}</p>
                <div className="flex flex-wrap gap-2">
                  {pack.chores.map((item) => {
                    const key = `${pack.id}:${item.name}`;
                    const alreadyExists = chores.some(
                      (c) => c.name.trim().toLowerCase() === item.name.trim().toLowerCase(),
                    );
                    const selected = selectedTemplates.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={alreadyExists}
                        onClick={() => toggleTemplate(key)}
                        className={cn(
                          "flex min-h-(--touch-target) items-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-colors",
                          alreadyExists
                            ? "cursor-not-allowed border-muted text-muted-foreground opacity-50"
                            : selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input hover:bg-accent",
                        )}
                      >
                        <span aria-hidden>{item.icon}</span>
                        {item.name}
                        {alreadyExists && <span className="text-xs">(added)</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTemplateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={importSelectedTemplates}
              disabled={importingTemplates || selectedTemplates.size === 0}
            >
              {importingTemplates
                ? "Adding..."
                : `Add ${selectedTemplates.size || ""} selected`.trim()}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
