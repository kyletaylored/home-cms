import { useState } from "react";
import { ScrollView, View, Text, TextInput, Pressable } from "react-native";
import { useRouter } from "expo-router";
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
    <ScrollView>
      <View className="gap-4 p-4">
        <TextInput
          className="min-h-[80px] rounded-md border border-gray-300 px-3 py-2"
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
          <Text className="font-semibold text-white">{loading ? "Generating..." : "Generate"}</Text>
        </Pressable>

        {errorMessage && (
          <View className="rounded-md bg-red-100 p-3">
            <Text className="text-red-700">{errorMessage}</Text>
          </View>
        )}

        {recipe && (
          <View className="gap-2 rounded-md bg-gray-50 p-4">
            <Text className="text-lg font-bold">{recipe.name}</Text>
            <Text className="text-gray-500">{recipe.description}</Text>
            <Text>{recipe.instructions}</Text>
            <View className="flex-row gap-2">
              <Pressable onPress={handleSave} className="rounded-md bg-primary px-4 py-2">
                <Text className="font-semibold text-white">Save recipe</Text>
              </Pressable>
              <Pressable onPress={handleGenerate} className="rounded-md border border-gray-300 px-4 py-2">
                <Text>Try again</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
