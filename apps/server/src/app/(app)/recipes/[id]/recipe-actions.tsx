"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { CUISINES, FOOD_GROUPS, type Recipe } from "@home-cms/shared";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";

interface RecipeDraft {
  name: string;
  description: string;
  instructions: string;
  servings: number;
  prepMinutes: string;
  cookMinutes: string;
  complexity: number | null;
  cuisine: string;
  kidFriendly: boolean;
  foodGroups: string[];
}

function parseNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.floor(num));
}

function toDraft(recipe: Recipe): RecipeDraft {
  return {
    name: recipe.name,
    description: recipe.description ?? "",
    instructions: recipe.instructions ?? "",
    servings: recipe.servings,
    prepMinutes: recipe.prepMinutes !== null ? String(recipe.prepMinutes) : "",
    cookMinutes: recipe.cookMinutes !== null ? String(recipe.cookMinutes) : "",
    complexity: recipe.complexity ?? null,
    cuisine: recipe.cuisine ?? CUISINES[0],
    kidFriendly: recipe.kidFriendly === 1,
    foodGroups: recipe.foodGroups,
  };
}

export function RecipeDetailActions({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<RecipeDraft>(() => toDraft(recipe));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function openEdit() {
    setDraft(toDraft(recipe));
    setErrorMessage(null);
    setEditing(true);
  }

  function toggleFoodGroup(group: string) {
    setDraft((d) => ({
      ...d,
      foodGroups: d.foodGroups.includes(group)
        ? d.foodGroups.filter((g) => g !== group)
        : [...d.foodGroups, group],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/recipes/${recipe.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name.trim(),
          description: draft.description.trim() || null,
          instructions: draft.instructions.trim() || null,
          servings: Math.max(1, draft.servings || 1),
          prepMinutes: parseNonNegativeInt(draft.prepMinutes),
          cookMinutes: parseNonNegativeInt(draft.cookMinutes),
          complexity: draft.complexity,
          cuisine: draft.cuisine,
          kidFriendly: draft.kidFriendly ? 1 : 0,
          foodGroups: draft.foodGroups,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(json?.error?.message ?? "Failed to update recipe");
        return;
      }
      setEditing(false);
      toast({ title: "Recipe updated" });
      router.refresh();
    } catch {
      setErrorMessage("Failed to update recipe");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/recipes/${recipe.id}`, { method: "DELETE" });
      // 404 means the recipe is already gone, which matches the user's intent.
      if (!res.ok && res.status !== 404) {
        toast({ title: "Failed to delete recipe", variant: "destructive" });
        return;
      }
      toast({ title: "Recipe deleted" });
      router.push("/recipes");
      router.refresh();
    } catch {
      toast({ title: "Failed to delete recipe", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={openEdit} disabled={deleting}>
        <Pencil aria-hidden />
        Edit recipe
      </Button>
      <ConfirmDelete
        name={recipe.name}
        title={`Delete ${recipe.name}`}
        description={`This deletes ${recipe.name} along with its ratings. It can't be undone.`}
        actionLabel="Delete recipe"
        onConfirm={handleDelete}
        trigger={
          <Button variant="outline" disabled={deleting} className="text-destructive">
            <Trash2 aria-hidden />
            Delete recipe
          </Button>
        }
      />

      <Dialog open={editing} onOpenChange={(open) => !open && setEditing(false)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit recipe</DialogTitle>
            <DialogDescription>Update the recipe details and instructions</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            {errorMessage && (
              <Alert variant="error" title="Could not save recipe">
                {errorMessage}
              </Alert>
            )}

            <Field label="Name" required>
              {(control) => (
                <Input
                  {...control}
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  required
                />
              )}
            </Field>

            <Field label="Description">
              {(control) => (
                <Textarea
                  {...control}
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  rows={2}
                />
              )}
            </Field>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Servings">
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    min={1}
                    value={draft.servings}
                    onChange={(e) => setDraft((d) => ({ ...d, servings: Number(e.target.value) }))}
                  />
                )}
              </Field>
              <Field label="Prep (min)">
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    min={0}
                    value={draft.prepMinutes}
                    onChange={(e) => setDraft((d) => ({ ...d, prepMinutes: e.target.value }))}
                  />
                )}
              </Field>
              <Field label="Cook (min)">
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    min={0}
                    value={draft.cookMinutes}
                    onChange={(e) => setDraft((d) => ({ ...d, cookMinutes: e.target.value }))}
                  />
                )}
              </Field>
              <Field label="Complexity">
                {(control) => (
                  <select
                    {...control}
                    value={draft.complexity ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        complexity: e.target.value === "" ? null : Number(e.target.value),
                      }))
                    }
                    className="flex h-9 min-h-(--touch-target) w-full rounded-md border border-input bg-transparent px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Not set</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Field label="Cuisine">
                {(control) => (
                  <select
                    {...control}
                    value={draft.cuisine}
                    onChange={(e) => setDraft((d) => ({ ...d, cuisine: e.target.value }))}
                    className="flex h-9 min-h-(--touch-target) rounded-md border border-input bg-transparent px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {CUISINES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <label className="mt-6 flex min-h-(--touch-target) items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.kidFriendly}
                  onChange={(e) => setDraft((d) => ({ ...d, kidFriendly: e.target.checked }))}
                />
                Kid-friendly
              </label>
            </div>

            <div>
              <p id="edit-recipe-food-groups-label" className="mb-2 text-sm font-medium">
                Food groups
              </p>
              <div
                role="group"
                aria-labelledby="edit-recipe-food-groups-label"
                className="flex flex-wrap gap-2"
              >
                {FOOD_GROUPS.map((group) => (
                  <FilterChip
                    key={group}
                    pressed={draft.foodGroups.includes(group)}
                    onPressedChange={() => toggleFoodGroup(group)}
                    className="capitalize"
                  >
                    {group}
                  </FilterChip>
                ))}
              </div>
            </div>

            <Field label="Instructions">
              {(control) => (
                <Textarea
                  {...control}
                  value={draft.instructions}
                  onChange={(e) => setDraft((d) => ({ ...d, instructions: e.target.value }))}
                  rows={6}
                />
              )}
            </Field>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving} disabled={!draft.name.trim()}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
