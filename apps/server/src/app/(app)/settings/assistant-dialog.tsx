"use client";

import { useState } from "react";
import type { AssistantPermission, McpConnection } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ACCESS_AREAS, levelsOf, mayAllowDeleting, toAccess, toPermissions, type AccessLevel } from "@/lib/mcp/access";

/** Someone an assistant can act as, with the most their role lets it do. */
export interface AssistantCandidate {
  id: string;
  name: string;
  allowed: AssistantPermission[];
}

export interface ConnectionInput {
  name: string;
  memberId: string;
  permissions: AssistantPermission[];
}

const LEVEL_LABELS: Record<AccessLevel, string> = { none: "No access", read: "See", write: "See and change" };

/** What a new connection starts with: enough to be useful, without money or deleting. */
const DEFAULT_PERMISSIONS: AssistantPermission[] = [
  "calendar:read",
  "meals:write",
  "recipes:write",
  "lists:write",
  "tasks:write",
  "chores:read",
];

/** Makes a connection, or changes one when `connection` is given. `onSave` returns what went wrong, or null. */
export function AssistantDialog({
  connection,
  candidates,
  onSave,
  onClose,
  returnFocus,
}: {
  connection: McpConnection | null;
  candidates: AssistantCandidate[];
  onSave: (input: ConnectionInput) => Promise<string | null>;
  onClose: () => void;
  /** Called once the dialog is gone. */
  returnFocus: () => void;
}) {
  const [name, setName] = useState(connection?.name ?? "");
  const [memberId, setMemberId] = useState(connection?.memberId ?? candidates[0]?.id ?? "");
  const [access, setAccess] = useState(() => toAccess(connection?.permissions ?? DEFAULT_PERMISSIONS));
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const member = candidates.find((candidate) => candidate.id === memberId);
  const allowed = toAccess(member?.allowed ?? []).levels;
  const mayDelete = mayAllowDeleting(access.levels);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setNameError("Enter a name");
      document.getElementById("assistant-name")?.focus();
      return;
    }
    const permissions = toPermissions(access);
    if (permissions.length === 0) return setError("Choose at least one thing the assistant can see");
    setSaving(true);
    setError(null);
    const problem = await onSave({ name: name.trim(), memberId, permissions });
    // On success the dialog is gone.
    if (problem) {
      setError(problem);
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{connection ? `Change ${connection.name}` : "Connect an assistant"}</DialogTitle>
          <DialogDescription>
            Everything it looks up goes to the company behind the assistant. Only allow what you are happy to share.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5" noValidate>
          <Field label="Name" id="assistant-name" required error={nameError ?? undefined}>
            {(control) => (
              <Input
                {...control}
                value={name}
                maxLength={80}
                placeholder="Claude on my laptop"
                onChange={(event) => {
                  setName(event.target.value);
                  setNameError(null);
                }}
              />
            )}
          </Field>

          {!connection && candidates.length > 1 && (
            <Field label="Acts as" helper="It never gets more rights than this person has. What it adds is in their name">
              {(control) => (
                <Select value={memberId} onValueChange={setMemberId}>
                  <SelectTrigger {...control}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((candidate) => (
                      <SelectItem key={candidate.id} value={candidate.id}>
                        {candidate.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
          )}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">What it can do</legend>
            <div className="divide-y divide-border rounded-lg border">
              {ACCESS_AREAS.map((area) => {
                const level = access.levels[area.id];
                const withheld = level === "write" && allowed[area.id] !== "write";
                return (
                  <div key={area.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <Label htmlFor={`access-${area.id}`}>{area.label}</Label>
                      {withheld && (
                        <p id={`access-${area.id}-note`} className="text-xs text-muted-foreground">
                          {member?.name} can&apos;t change these, so the assistant can&apos;t either
                        </p>
                      )}
                    </div>
                    <Select
                      value={level}
                      onValueChange={(value) => {
                        setError(null);
                        setAccess((current) => ({
                          ...current,
                          levels: { ...current.levels, [area.id]: value as AccessLevel },
                        }));
                      }}
                    >
                      <SelectTrigger
                        id={`access-${area.id}`}
                        aria-describedby={withheld ? `access-${area.id}-note` : undefined}
                        className="w-40 shrink-0"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {levelsOf(area.id).map((option) => (
                          <SelectItem key={option} value={option}>
                            {LEVEL_LABELS[option]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
          </fieldset>

          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="assistant-delete">Allow deleting</Label>
              <p id="assistant-delete-note" className="text-sm text-muted-foreground">
                For good, in the meal plan, recipes, lists and tasks it can change
              </p>
            </div>
            <Switch
              id="assistant-delete"
              aria-describedby="assistant-delete-note"
              checked={access.canDelete && mayDelete}
              disabled={!mayDelete}
              onCheckedChange={(canDelete) => setAccess((current) => ({ ...current, canDelete }))}
            />
          </div>

          {error && <Alert variant="error" title={error} />}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {connection ? "Save" : "Connect"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
