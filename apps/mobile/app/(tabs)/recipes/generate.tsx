import { useState } from "react";
import { ScrollView, View, Text, TextInput, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { THEME } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import type { ApiData } from "@/lib/api/contract";

type GeneratedRecipe = ApiData<"post", "/ai/generate">["recipe"];

export default function GenerateRecipeScreen() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [recipe, setRecipe] = useState<GeneratedRecipe | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setErrorMessage(null);
    setRecipe(null);
    const res = await apiClient.post("/ai/generate", {
      body: { prompt, constraints: [], cuisine: "any", excludeRecipeNames: [] },
    });
    setLoading(false);
    if (res.error) {
      setErrorMessage(res.error.message);
      return;
    }
    if (res.data) setRecipe(res.data.recipe);
  }

  async function handleSave() {
    if (!recipe) return;
    const res = await apiClient.post("/recipes", {
      body: { ...recipe, source: "ai", components: [], ingredients: [] },
    });
    if (res.data) router.replace(`/recipes/${res.data.id}`);
  }

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="gap-4 p-4">
        <TextInput
          className="min-h-[80px] rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={THEME.light.mutedForeground}
          placeholder="Describe the meal you want"
          value={prompt}
          onChangeText={setPrompt}
          multiline
          textAlignVertical="top"
        />
        <Pressable
          onPress={handleGenerate}
          disabled={loading || !prompt.trim()}
          className="items-center rounded-md bg-primary py-3 disabled:opacity-50"
        >
          <Text className="font-medium text-primary-foreground">{loading ? "Generating" : "Generate"}</Text>
        </Pressable>

        {errorMessage && (
          <View className="rounded-md border border-destructive bg-card p-3">
            <Text className="text-destructive">{errorMessage}</Text>
          </View>
        )}

        {recipe && (
          <View className="gap-2 rounded-lg border border-border bg-card p-4">
            <Text className="text-lg font-medium text-foreground">{recipe.name}</Text>
            <Text className="text-muted-foreground">{recipe.description}</Text>
            <Text className="text-foreground">{recipe.instructions}</Text>
            <View className="flex-row gap-2">
              <Pressable onPress={handleSave} className="rounded-md bg-primary px-4 py-2">
                <Text className="font-medium text-primary-foreground">Save recipe</Text>
              </Pressable>
              <Pressable onPress={handleGenerate} className="rounded-md border border-border bg-card px-4 py-2">
                <Text className="text-foreground">Try again</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
