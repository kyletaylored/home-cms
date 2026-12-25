"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { CUISINES, type CatalogItem } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FoodPicker } from "@/components/food-picker";
import { useToast } from "@/components/ui/use-toast";

const CONSTRAINT_OPTIONS = ["gluten-free", "dairy-free", "vegetarian", "under-30-minutes", "one-pan"];

export interface GeneratedIngredient {
  name: string;
  quantity: string;
  category: string;
  optional: boolean;
  catalogMatch?: CatalogItem | null;
}

export interface GeneratedRecipe {
  name: string;
  description: string;
  instructions: string;
  servings: number;
  prepMinutes: number;
  cookMinutes: number;
  complexity: number;
  kidFriendly: number;
  cuisine: string;
  foodGroups: string[];
  tags: string[];
  ingredients: GeneratedIngredient[];
}

interface MatchedIngredientRow {
  catalogId: string;
  name: string;
  quantity: string;
  optional: boolean;
}

export function GenerateForm({
  aiConfigured = true,
  aiProviderLabel = "AI",
  isAdmin = false,
  initialRecipe = null,
}: {
  aiConfigured?: boolean;
  aiProviderLabel?: string;
  isAdmin?: boolean;
  initialRecipe?: GeneratedRecipe | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [constraints, setConstraints] = useState<string[]>([]);
  const [cuisine, setCuisine] = useState("any");
  const [loading, setLoading] = useState(false);
  const [recipe, setRecipe] = useState<GeneratedRecipe | null>(initialRecipe);
  const [ingredientRows, setIngredientRows] = useState<MatchedIngredientRow[]>(() =>
    initialRecipe ? splitGeneratedIngredients(initialRecipe.ingredients).matched : [],
  );
  const [unmatchedIngredients, setUnmatchedIngredients] = useState<GeneratedIngredient[]>(() =>
    initialRecipe ? splitGeneratedIngredients(initialRecipe.ingredients).unmatched : [],
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTargetIndex, setPickerTargetIndex] = useState<number | null>(null);
  const [pickerInitialSearch, setPickerInitialSearch] = useState("");
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [rawText, setRawText] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function toggleConstraint(value: string) {
    setConstraints((c) => (c.includes(value) ? c.filter((v) => v !== value) : [...c, value]));
  }

  function applyRecipe(nextRecipe: GeneratedRecipe) {
    const { matched, unmatched } = splitGeneratedIngredients(nextRecipe.ingredients);
    setRecipe(nextRecipe);
    setIngredientRows(matched);
    setUnmatchedIngredients(unmatched);
  }

  function openPickerForUnmatched(index: number) {
    const item = unmatchedIngredients[index];
    if (!item) return;
    setPickerTargetIndex(index);
    setPickerInitialSearch(item.name);
    setPickerOpen(true);
  }

  function openPickerForAdd() {
    setPickerTargetIndex(null);
    setPickerInitialSearch("");
    setPickerOpen(true);
  }

  function handlePickedIngredients(items: CatalogItem[]) {
    if (items.length === 0) return;
    const targetItem = pickerTargetIndex !== null ? unmatchedIngredients[pickerTargetIndex] : null;
    const fallbackQuantity = targetItem?.quantity ?? "";
    const fallbackOptional = targetItem?.optional ?? false;

    setIngredientRows((rows) => {
      const nextRows = rows.map((r) => ({ ...r }));
      const byId = new Map(nextRows.map((r) => [r.catalogId, r]));
      items.forEach((item, i) => {
        const qty = i === 0 ? fallbackQuantity : "";
        const opt = i === 0 ? fallbackOptional : false;
        const existing = byId.get(item.id);
        if (existing) {
          existing.quantity = combineQuantities(existing.quantity, qty);
          existing.optional = existing.optional && opt;
        } else {
          const added: MatchedIngredientRow = {
            catalogId: item.id,
            name: item.name,
            quantity: qty,
            optional: opt,
          };
          byId.set(item.id, added);
          nextRows.push(added);
        }
      });
      return nextRows;
    });

    if (pickerTargetIndex !== null) {
      const resolvedIndex = pickerTargetIndex;
      setUnmatchedIngredients((list) => list.filter((_, idx) => idx !== resolvedIndex));
    }
    setPickerTargetIndex(null);
    setPickerInitialSearch("");
  }

  function removeMatchedIngredient(catalogId: string) {
    setIngredientRows((rows) => rows.filter((row) => row.catalogId !== catalogId));
  }

  async function handleGenerate() {
    setLoading(true);
    setRecipe(null);
    setIngredientRows([]);
    setUnmatchedIngredients([]);
    setRawText(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, constraints, cuisine, excludeRecipeNames: [] }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMessage(json.error?.message ?? "Generation failed");
        setRawText(json.data?.raw ?? null);
        return;
      }
      applyRecipe(json.data.recipe);
      setRawText(json.data.raw);
    } finally {
      setLoading(false);
    }
  }

  function onSaveClick() {
    if (!recipe) return;
    if (unmatchedIngredients.length > 0) {
      setConfirmSaveOpen(true);
      return;
    }
    void handleSave();
  }

  async function handleSave() {
    if (!recipe) return;
    const res = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: recipe.name,
        description: recipe.description,
        instructions: recipe.instructions,
        servings: recipe.servings,
        prepMinutes: recipe.prepMinutes,
        cookMinutes: recipe.cookMinutes,
        complexity: recipe.complexity,
        kidFriendly: recipe.kidFriendly,
        cuisine: recipe.cuisine,
        foodGroups: recipe.foodGroups,
        tags: recipe.tags,
        source: "ai",
        components: [],
        ingredients: ingredientRows.map((row) => ({
          catalogId: row.catalogId,
          componentIndex: null,
          quantity: row.quantity || null,
          optional: row.optional,
        })),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: json.error?.message ?? "Failed to save recipe", variant: "destructive" });
      return;
    }
    toast({ title: "Recipe saved" });
    router.push(`/recipes/${json.data.id}`);
  }

  return (
    <div className="space-y-6">
      {!aiConfigured && (
        <Alert
          variant="warning"
          title={`No ${aiProviderLabel} API key configured`}
          action={
            isAdmin ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/settings">Open Settings</Link>
              </Button>
            ) : undefined
          }
        >
          {isAdmin
            ? `Add an API key for ${aiProviderLabel} in Settings to generate recipes.`
            : `Ask an admin to add an API key for ${aiProviderLabel} in Settings to generate recipes.`}
        </Alert>
      )}

      <textarea
        placeholder="Describe the meal you want (e.g. 'a quick weeknight chicken dinner the kids will eat')"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        rows={3}
        className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
      />

      <div>
        <p className="mb-2 text-sm font-medium">Constraints</p>
        <div className="flex flex-wrap gap-2">
          {CONSTRAINT_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => toggleConstraint(option)}
              className={`min-h-(--touch-target) min-w-(--touch-target) rounded-full border px-3 py-1 text-xs ${
                constraints.includes(option) ? "bg-primary text-primary-foreground" : ""
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <label className="block text-sm">
        Cuisine
        <select
          value={cuisine}
          onChange={(e) => setCuisine(e.target.value)}
          className="ml-2 h-9 rounded-md border border-input bg-transparent px-2 text-sm"
        >
          <option value="any">any</option>
          {CUISINES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <Button onClick={handleGenerate} disabled={loading || !aiConfigured || !prompt.trim()}>
        {loading ? "Generating..." : "Generate"}
      </Button>

      {errorMessage && (
        <div className="space-y-2 rounded-md border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">{errorMessage}</p>
          {rawText && <pre className="overflow-x-auto text-xs text-muted-foreground">{rawText}</pre>}
          <Button variant="outline" onClick={handleGenerate}>
            Try again
          </Button>
        </div>
      )}

      {recipe && (
        <div className="space-y-3 rounded-md border p-4">
          <h2 className="text-lg font-semibold">{recipe.name}</h2>
          <p className="text-sm text-muted-foreground">{recipe.description}</p>
          <p className="text-xs text-muted-foreground">
            Complexity {recipe.complexity} · {recipe.cuisine} · Serves {recipe.servings}
          </p>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">Matched ingredients</p>
              <Button type="button" variant="outline" size="sm" onClick={openPickerForAdd}>
                Pick ingredients
              </Button>
            </div>
            {ingredientRows.length > 0 ? (
              <ul className="space-y-1 text-sm">
                {ingredientRows.map((row) => (
                  <li key={row.catalogId} className="flex items-center justify-between gap-2">
                    <span>
                      {row.name}
                      {row.quantity ? ` — ${row.quantity}` : ""}
                      {row.optional ? (
                        <span className="text-muted-foreground"> (optional)</span>
                      ) : null}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="min-h-(--touch-target) min-w-(--touch-target)"
                      aria-label={`Remove ${row.name}`}
                      onClick={() => removeMatchedIngredient(row.catalogId)}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No ingredients matched the catalog yet.</p>
            )}
          </div>

          {unmatchedIngredients.length > 0 && (
            <Alert variant="warning" title="Review unmatched ingredients">
              <p className="mb-2">
                These generated ingredients aren&apos;t matched in the ingredient list yet, so they
                won&apos;t be saved, put on the shopping list or checked against what your family
                avoids. Pick or add each one that matters:
              </p>
              <ul className="space-y-2 text-sm">
                {unmatchedIngredients.map((ingredient, i) => (
                  <li key={`${ingredient.name}-${i}`} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {ingredient.name}
                      {ingredient.quantity ? ` — ${ingredient.quantity}` : ""}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openPickerForUnmatched(i)}
                    >
                      Pick or add
                    </Button>
                  </li>
                ))}
              </ul>
            </Alert>
          )}

          <FoodPicker
            open={pickerOpen}
            onOpenChange={(next) => {
              setPickerOpen(next);
              if (!next) {
                setPickerTargetIndex(null);
                setPickerInitialSearch("");
              }
            }}
            mode="ingredients"
            title={
              pickerTargetIndex !== null && unmatchedIngredients[pickerTargetIndex]
                ? `Match "${unmatchedIngredients[pickerTargetIndex].name}"`
                : "Pick ingredients"
            }
            description="Browse by group or category, search, or add a missing food to the shared list."
            initialSearch={pickerInitialSearch}
            onAddIngredients={handlePickedIngredients}
          />

          <div className="whitespace-pre-line text-sm">{recipe.instructions}</div>
          <div className="flex gap-2">
            <Button onClick={onSaveClick}>Save recipe</Button>
            <Button variant="outline" onClick={handleGenerate}>
              Try again
            </Button>
          </div>

          <AlertDialog open={confirmSaveOpen} onOpenChange={setConfirmSaveOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Save without unmatched ingredients?</AlertDialogTitle>
                <AlertDialogDescription>
                  These generated ingredients aren&apos;t matched yet, so they won&apos;t be saved,
                  put on the shopping list, or checked against what your family avoids:{" "}
                  {unmatchedIngredients.map((item) => item.name).join(", ")}.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setConfirmSaveOpen(false);
                    void handleSave();
                  }}
                >
                  Save anyway
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}

function combineQuantities(existing: string, next: string): string {
  const a = existing.trim();
  const b = next.trim();
  if (!a) return b;
  if (!b) return a;
  return `${a} + ${b}`;
}

function splitGeneratedIngredients(ingredients: GeneratedIngredient[]) {
  const byCatalogId = new Map<string, MatchedIngredientRow>();
  const matched: MatchedIngredientRow[] = [];
  const unmatched: GeneratedIngredient[] = [];
  for (const item of ingredients) {
    if (item.catalogMatch) {
      const existing = byCatalogId.get(item.catalogMatch.id);
      if (existing) {
        existing.quantity = combineQuantities(existing.quantity, item.quantity ?? "");
        existing.optional = existing.optional && item.optional;
      } else {
        const row: MatchedIngredientRow = {
          catalogId: item.catalogMatch.id,
          name: item.catalogMatch.name,
          quantity: item.quantity ?? "",
          optional: item.optional,
        };
        byCatalogId.set(item.catalogMatch.id, row);
        matched.push(row);
      }
    } else {
      unmatched.push(item);
    }
  }
  return { matched, unmatched };
}
