import { useCallback, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { View, Text, TextInput, Pressable, Switch } from "react-native";
import { CUISINES, THEME } from "@home-cms/shared";
import type { Recipe } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { apiClient } from "@/lib/api/client";
import { cacheRecipes, getCachedRecipes } from "@/lib/cache/local-cache";

export default function RecipesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [kidFriendlyOnly, setKidFriendlyOnly] = useState(false);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadRecipes = useCallback(async () => {
    try {
      const res = await apiClient.get("/recipes", {
        query: {
          limit: "50",
          search: search || undefined,
          cuisine: cuisine ?? undefined,
          kid_friendly: kidFriendlyOnly ? "1" : undefined,
        },
      });
      if (res.data) {
        setRecipes(res.data.items);
        await cacheRecipes(res.data.items);
      }
    } catch {
      setRecipes(await getCachedRecipes());
    }
  }, [search, cuisine, kidFriendlyOnly]);

  // Also when coming back to this screen, so a recipe just added is in the list.
  useFocusEffect(
    useCallback(() => {
      debounceRef.current = setTimeout(loadRecipes, 300);
      return () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
      };
    }, [loadRecipes]),
  );

  return (
    <View className="flex-1 bg-background">
      <View className="gap-2 p-3">
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => router.push("/recipes/new")}
            accessibilityRole="button"
            className="min-h-[44px] flex-1 items-center justify-center rounded-md bg-primary px-3"
          >
            <Text className="font-medium text-primary-foreground">New recipe</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/recipes/generate")}
            accessibilityRole="button"
            className="min-h-[44px] flex-1 items-center justify-center rounded-md border border-border bg-card px-3"
          >
            <Text className="font-medium text-foreground">Generate</Text>
          </Pressable>
        </View>
        <TextInput
          className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={THEME.light.mutedForeground}
          placeholder="Search recipes"
          value={search}
          onChangeText={setSearch}
          accessibilityLabel="Search recipes"
        />
        <View className="flex-row flex-wrap gap-2">
          {CUISINES.slice(0, 8).map((c) => (
            <Pressable key={c} onPress={() => setCuisine(cuisine === c ? null : c)}>
              <View className={`rounded-md px-3 py-1.5 ${cuisine === c ? "bg-primary" : "bg-secondary"}`}>
                <Text className={`text-xs ${cuisine === c ? "font-medium text-primary-foreground" : "text-foreground"}`}>{c}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        <View className="flex-row items-center gap-2">
          <Switch
            value={kidFriendlyOnly}
            onValueChange={setKidFriendlyOnly}
            trackColor={{ false: THEME.light.secondary, true: THEME.light.primary }}
            thumbColor={THEME.light.card}
          />
          <Text className="text-sm text-foreground">Kid-friendly only</Text>
        </View>
      </View>

      <FlashList
        data={recipes}
        keyExtractor={(item) => item.id}
        estimatedItemSize={96}
        contentContainerStyle={{ padding: 12 }}
        renderItem={({ item }) => (
          <View className="mb-2">
            <RecipeCard recipe={item} size="card" onPress={() => router.push(`/recipes/${item.id}`)} />
          </View>
        )}
      />
    </View>
  );
}
