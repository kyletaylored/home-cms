import { useMemo, useState } from "react";
import { Alert, ScrollView, View, Text, TextInput, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/components/theme-provider";
import { ErrorMessage } from "@/components/error-message";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import type { ApiData } from "@/lib/api/contract";
import { OFFLINE_MESSAGE, useSaveRecipe } from "@/lib/hooks/use-save-recipe";

type GeneratedRecipe = ApiData<"post", "/ai/generate">["recipe"];
type GeneratedIngredient = GeneratedRecipe["ingredients"][number];

interface MatchedIngredientRow {
  catalogId: string;
  name: string;
  quantity: string;
  optional: boolean;
}

function getCatalogMatch(value: unknown): { id: string; name: string } | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id === "string" && typeof record.name === "string") {
    return { id: record.id, name: record.name };
  }
  return null;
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
    const match = getCatalogMatch(item.catalogMatch);
    if (match) {
      const existing = byCatalogId.get(match.id);
      if (existing) {
        existing.quantity = combineQuantities(existing.quantity, item.quantity ?? "");
        existing.optional = existing.optional && item.optional;
      } else {
        const row: MatchedIngredientRow = {
          catalogId: match.id,
          name: match.name,
          quantity: item.quantity ?? "",
          optional: item.optional,
        };
        byCatalogId.set(match.id, row);
        matched.push(row);
      }
    } else {
      unmatched.push(item);
    }
  }
  return { matched, unmatched };
}

// Worded here, because the server's own text isn't written for people.
const GENERATE_REFUSED: Record<string, string> = {
  AI_NOT_CONFIGURED: "The AI provider isn't set up, or it didn't answer. Check it in Settings on the web app.",
  AI_PARSE_FAILED: "The AI's answer couldn't be read as a recipe. Try again.",
  UNAUTHORIZED: "The app is signed out, so it can't generate a recipe.",
};

const GENERATE_FAILED: Record<ApiOfflineError["reason"], string> = {
  unreachable: OFFLINE_MESSAGE,
  timeout: "The recipe took too long to generate. Try again.",
  "bad-answer": "The server couldn't generate a recipe. Try again later.",
};

export default function GenerateRecipeScreen() {
  const { colors } = useTheme();
  const { save, saving, error: saveError, clearError: clearSaveError } = useSaveRecipe();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [recipe, setRecipe] = useState<GeneratedRecipe | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { matched, unmatched } = useMemo(
    () => (recipe ? splitGeneratedIngredients(recipe.ingredients) : { matched: [], unmatched: [] }),
    [recipe],
  );

  async function handleGenerate() {
    setLoading(true);
    setErrorMessage(null);
    clearSaveError();
    setRecipe(null);
    try {
      const res = await apiClient.post("/ai/generate", {
        body: { prompt, constraints: [], cuisine: "any", excludeRecipeNames: [] },
      });
      if (res.error) setErrorMessage(GENERATE_REFUSED[res.error.code] ?? "The recipe wasn't generated. Try again.");
      else if (res.data) setRecipe(res.data.recipe);
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
      setErrorMessage(GENERATE_FAILED[e.reason]);
    } finally {
      setLoading(false);
    }
  }

  function handleSave() {
    if (!recipe) return;
    void save({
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
      ingredients: matched.map((row) => ({
        catalogId: row.catalogId,
        componentIndex: null,
        quantity: row.quantity || null,
        optional: row.optional,
      })),
    });
  }

  function onSavePress() {
    if (!recipe) return;
    if (unmatched.length > 0) {
      const names = unmatched.map((item) => item.name).join(", ");
      Alert.alert(
        "Save without unmatched ingredients?",
        `These ingredients aren't matched yet and won't be saved, added to the shopping list, or checked against family avoidances: ${names}`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Save anyway", onPress: handleSave },
        ],
      );
      return;
    }
    handleSave();
  }

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic">
      <View className="gap-4 p-4">
        <TextInput
          className="min-h-[80px] rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={colors.mutedForeground}
          placeholder="Describe the meal you want"
          value={prompt}
          onChangeText={setPrompt}
          multiline
          textAlignVertical="top"
        />
        <Pressable
          onPress={handleGenerate}
          accessibilityRole="button"
          disabled={loading || saving || !prompt.trim()}
          className="min-h-[44px] items-center justify-center rounded-md bg-primary py-3 disabled:opacity-50"
        >
          <Text className="font-medium text-primary-foreground">{loading ? "Generating" : "Generate"}</Text>
        </Pressable>

        <ErrorMessage>{errorMessage}</ErrorMessage>

        {recipe && (
          <View className="gap-3 rounded-lg border border-border bg-card p-4">
            <Text className="text-lg font-medium text-foreground">{recipe.name}</Text>
            <Text className="text-muted-foreground">{recipe.description}</Text>

            <View className="gap-1">
              <Text className="text-sm font-medium text-foreground">Matched ingredients</Text>
              {matched.length > 0 ? (
                matched.map((row) => (
                  <Text key={row.catalogId} className="text-sm text-foreground">
                    • {row.name}
                    {row.quantity ? ` — ${row.quantity}` : ""}
                    {row.optional ? " (optional)" : ""}
                  </Text>
                ))
              ) : (
                <Text className="text-sm text-muted-foreground">
                  No ingredients matched the catalog yet.
                </Text>
              )}
            </View>

            {unmatched.length > 0 && (
              <View className="gap-1 rounded-md border border-border bg-secondary p-3">
                <View className="flex-row items-center gap-2">
                  <Ionicons name="warning-outline" size={16} color={colors.foreground} />
                  <Text className="text-sm font-medium text-foreground">
                    Unmatched ingredients
                  </Text>
                </View>
                <Text className="text-sm text-muted-foreground">
                  These won&apos;t be saved, added to the shopping list, or checked against what
                  your family avoids:
                </Text>
                {unmatched.map((ingredient, i) => (
                  <Text key={`${ingredient.name}-${i}`} className="text-sm text-foreground">
                    • {ingredient.name}
                    {ingredient.quantity ? ` — ${ingredient.quantity}` : ""}
                    {ingredient.optional ? " (optional)" : ""}
                  </Text>
                ))}
              </View>
            )}

            <Text className="text-foreground">{recipe.instructions}</Text>
            <ErrorMessage>{saveError}</ErrorMessage>
            <View className="flex-row gap-2">
              <Pressable
                onPress={onSavePress}
                accessibilityRole="button"
                disabled={saving}
                className="min-h-[44px] justify-center rounded-md bg-primary px-4 py-2 disabled:opacity-50"
              >
                <Text className="font-medium text-primary-foreground">{saving ? "Saving" : "Save recipe"}</Text>
              </Pressable>
              <Pressable
                onPress={handleGenerate}
                accessibilityRole="button"
                disabled={saving}
                className="min-h-[44px] justify-center rounded-md border border-border bg-card px-4 py-2 disabled:opacity-50"
              >
                <Text className="text-foreground">Try again</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
