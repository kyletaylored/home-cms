"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CUISINES } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

const CONSTRAINT_OPTIONS = ["gluten-free", "dairy-free", "vegetarian", "under-30-minutes", "one-pan"];

interface GeneratedIngredient {
  name: string;
  quantity: string;
  category: string;
  optional: boolean;
}

interface GeneratedRecipe {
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

export function GenerateForm({
  aiConfigured = true,
  aiProviderLabel = "AI",
  isAdmin = false,
}: {
  aiConfigured?: boolean;
  aiProviderLabel?: string;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [constraints, setConstraints] = useState<string[]>([]);
  const [cuisine, setCuisine] = useState("any");
  const [loading, setLoading] = useState(false);
  const [recipe, setRecipe] = useState<GeneratedRecipe | null>(null);
  const [rawText, setRawText] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function toggleConstraint(value: string) {
    setConstraints((c) => (c.includes(value) ? c.filter((v) => v !== value) : [...c, value]));
  }

  async function handleGenerate() {
    setLoading(true);
    setRecipe(null);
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
      setRecipe(json.data.recipe);
      setRawText(json.data.raw);
    } finally {
      setLoading(false);
    }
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
        ingredients: [],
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
          <ul className="list-inside list-disc text-sm">
            {recipe.ingredients.map((ingredient, i) => (
              <li key={i}>
                {ingredient.name} — {ingredient.quantity}
              </li>
            ))}
          </ul>
          <div className="whitespace-pre-line text-sm">{recipe.instructions}</div>
          <div className="flex gap-2">
            <Button onClick={handleSave}>Save recipe</Button>
            <Button variant="outline" onClick={handleGenerate}>
              Try again
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
