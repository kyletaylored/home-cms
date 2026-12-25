"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CUISINES, FOOD_GROUPS, COMPONENT_ROLES } from "@home-cms/shared";
import type { CatalogItem, ImportedRecipeDraft } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { FilterChip } from "@/components/ui/filter-chip";
import { RecipeIngredientRow } from "@/components/recipe-ingredient-row";
import { FoodPicker } from "@/components/food-picker";
import { useToast } from "@/components/ui/use-toast";
import { ImportUrlDialog } from "./import-url-dialog";

interface IngredientRow {
  catalogId: string;
  name: string;
  quantity: string;
  componentIndex: number | null;
}

interface ComponentRow {
  role: string;
  label: string;
}

function toSafeHttpUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

interface NewRecipeFormProps {
  hasAiProvider?: boolean;
}

export function NewRecipeForm({ hasAiProvider = false }: NewRecipeFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [servings, setServings] = useState(4);
  const [prepMinutes, setPrepMinutes] = useState(10);
  const [cookMinutes, setCookMinutes] = useState(20);
  const [complexity, setComplexity] = useState(2);
  const [kidFriendly, setKidFriendly] = useState(true);
  const [cuisine, setCuisine] = useState<string>(CUISINES[0]);
  const [foodGroups, setFoodGroups] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [source, setSource] = useState<string>("user");
  const [importedSourceUrl, setImportedSourceUrl] = useState<string | null>(null);
  const [importedExtractionMethod, setImportedExtractionMethod] = useState<"json-ld" | "ai" | null>(null);
  const [unmatchedIngredients, setUnmatchedIngredients] = useState<string[]>([]);
  const [components, setComponents] = useState<ComponentRow[]>([]);
  const [ingredientRows, setIngredientRows] = useState<IngredientRow[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function handleImportedDraft(draft: ImportedRecipeDraft, extractionMethod: "json-ld" | "ai") {
    setName(draft.name);
    setDescription(draft.description ?? "");
    setInstructions(draft.instructions ?? "");
    setServings(draft.servings);
    if (draft.prepMinutes !== null) setPrepMinutes(draft.prepMinutes);
    if (draft.cookMinutes !== null) setCookMinutes(draft.cookMinutes);
    if (draft.cuisine && CUISINES.includes(draft.cuisine as (typeof CUISINES)[number])) {
      setCuisine(draft.cuisine);
    }
    setFoodGroups(draft.foodGroups.filter((g) => FOOD_GROUPS.includes(g as (typeof FOOD_GROUPS)[number])));
    setTags(draft.tags);
    setSource(draft.sourceUrl);
    setImportedSourceUrl(draft.sourceUrl);
    setImportedExtractionMethod(extractionMethod);

    const seen = new Set<string>();
    const matched: IngredientRow[] = [];
    const unmatched: string[] = [];
    for (const item of draft.ingredients) {
      if (item.catalogMatch) {
        if (!seen.has(item.catalogMatch.id)) {
          seen.add(item.catalogMatch.id);
          matched.push({
            catalogId: item.catalogMatch.id,
            name: item.catalogMatch.name,
            quantity: item.quantity ?? "",
            componentIndex: null,
          });
        }
      } else {
        unmatched.push(item.raw);
      }
    }
    setIngredientRows(matched);
    setUnmatchedIngredients(unmatched);
    toast({ title: "Recipe details filled in for review" });
  }

  function addComponent() {
    setComponents((c) => [...c, { role: COMPONENT_ROLES[0], label: "" }]);
  }

  function addIngredients(items: CatalogItem[]) {
    setIngredientRows((rows) => {
      const existingIds = new Set(rows.map((r) => r.catalogId));
      const fresh = items.filter((item) => {
        if (existingIds.has(item.id)) return false;
        existingIds.add(item.id);
        return true;
      });
      if (fresh.length === 0) return rows;
      return [
        ...rows,
        ...fresh.map((item) => ({
          catalogId: item.id,
          name: item.name,
          quantity: "",
          componentIndex: null,
        })),
      ];
    });
  }

  function toggleFoodGroup(group: string) {
    setFoodGroups((groups) =>
      groups.includes(group) ? groups.filter((g) => g !== group) : [...groups, group],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description: description || null,
        instructions: instructions || null,
        servings,
        prepMinutes,
        cookMinutes,
        complexity,
        kidFriendly: kidFriendly ? 1 : 0,
        cuisine,
        foodGroups,
        tags,
        source,
        components,
        ingredients: ingredientRows.map((row) => ({
          catalogId: row.catalogId,
          componentIndex: row.componentIndex,
          quantity: row.quantity || null,
        })),
      }),
    });
    const json = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      toast({ title: json.error?.message ?? "Failed to save recipe", variant: "destructive" });
      return;
    }
    toast({ title: "Recipe saved" });
    router.push(`/recipes/${json.data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Enter a recipe below or pull details from a web page</p>
        <ImportUrlDialog hasAiProvider={hasAiProvider} onImport={handleImportedDraft} />
      </div>

      {importedSourceUrl && (() => {
        const safeHref = toSafeHttpUrl(importedSourceUrl);
        return (
          <Alert
            variant="info"
            title={
              importedExtractionMethod === "ai"
                ? "AI read this page — review before saving"
                : "Imported for review"
            }
            dismissible
            onDismiss={() => {
              setImportedSourceUrl(null);
              setImportedExtractionMethod(null);
            }}
          >
            Check the fields below before saving.
            {safeHref ? (
              <>
                {" "}Source:{" "}
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 break-all"
                >
                  {safeHref}
                </a>
              </>
            ) : null}
          </Alert>
        );
      })()}

      <Field label="Name" required>
        {(control) => (
          <Input
            {...control}
            placeholder="Recipe name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        )}
      </Field>
      <Textarea
        placeholder="Description"
        aria-label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={2}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="text-sm">
          Servings
          <Input type="number" value={servings} onChange={(e) => setServings(Number(e.target.value))} />
        </label>
        <label className="text-sm">
          Prep (min)
          <Input type="number" value={prepMinutes} onChange={(e) => setPrepMinutes(Number(e.target.value))} />
        </label>
        <label className="text-sm">
          Cook (min)
          <Input type="number" value={cookMinutes} onChange={(e) => setCookMinutes(Number(e.target.value))} />
        </label>
        <label className="text-sm">
          Complexity
          <select
            value={complexity}
            onChange={(e) => setComplexity(Number(e.target.value))}
            className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="text-sm">
          Cuisine
          <select
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            className="ml-2 h-9 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            {CUISINES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-(--touch-target) items-center gap-2 text-sm">
          <input type="checkbox" checked={kidFriendly} onChange={(e) => setKidFriendly(e.target.checked)} />
          Kid-friendly
        </label>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">Food groups</p>
        <div className="flex flex-wrap gap-2">
          {FOOD_GROUPS.map((group) => (
            <FilterChip
              key={group}
              pressed={foodGroups.includes(group)}
              onPressedChange={() => toggleFoodGroup(group)}
              className="capitalize"
            >
              {group}
            </FilterChip>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium">Components</p>
          <Button type="button" variant="outline" size="sm" onClick={addComponent}>
            Add component
          </Button>
        </div>
        <div className="space-y-2">
          {components.map((component, index) => (
            <div key={index} className="flex gap-2">
              <select
                value={component.role}
                onChange={(e) =>
                  setComponents((rows) =>
                    rows.map((r, i) => (i === index ? { ...r, role: e.target.value } : r)),
                  )
                }
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {COMPONENT_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Label"
                value={component.label}
                onChange={(e) =>
                  setComponents((rows) =>
                    rows.map((r, i) => (i === index ? { ...r, label: e.target.value } : r)),
                  )
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm font-medium">Ingredients</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
            Pick ingredients
          </Button>
        </div>
        <FoodPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          mode="ingredients"
          title="Pick ingredients"
          description="Browse by group or category, search, or add a missing food to the shared list."
          onAddIngredients={addIngredients}
        />
        <div className="mt-2 space-y-2">
          {ingredientRows.map((row, index) => (
            <RecipeIngredientRow
              key={index}
              name={row.name}
              quantity={row.quantity}
              componentIndex={row.componentIndex}
              componentOptions={components.map((c) => c.label || c.role)}
              onQuantityChange={(quantity) =>
                setIngredientRows((rows) => rows.map((r, i) => (i === index ? { ...r, quantity } : r)))
              }
              onComponentChange={(componentIndex) =>
                setIngredientRows((rows) => rows.map((r, i) => (i === index ? { ...r, componentIndex } : r)))
              }
            />
          ))}
        </div>
        {unmatchedIngredients.length > 0 && (
          <Alert
            variant="warning"
            className="mt-3"
            title="Review unmatched ingredients"
            dismissible
            onDismiss={() => setUnmatchedIngredients([])}
          >
            <p className="mb-2">These lines aren&apos;t in the ingredient list above, so they won&apos;t be saved, put on the shopping list or checked against what your family avoids. Add the ones that matter:</p>
            <ul className="list-inside list-disc space-y-0.5 text-sm">
              {unmatchedIngredients.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </Alert>
        )}
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">Instructions (markdown)</p>
        <Textarea
          aria-label="Instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={8}
        />
      </div>

      <Button type="submit" disabled={submitting || !name.trim()}>
        {submitting ? "Saving..." : "Save recipe"}
      </Button>
    </form>
  );
}
