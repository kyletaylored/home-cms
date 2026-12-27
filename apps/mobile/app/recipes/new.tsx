import { useRef, useState } from "react";
import { ScrollView, View, Text, TextInput, Pressable, Switch } from "react-native";
import { CUISINES, THEME } from "@home-cms/shared";
import type { CatalogItem } from "@home-cms/shared";
import { ErrorMessage } from "@/components/error-message";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { OFFLINE_MESSAGE, useSaveRecipe } from "@/lib/hooks/use-save-recipe";

interface IngredientRow {
  catalogId: string;
  name: string;
  quantity: string;
}

export default function NewRecipeScreen() {
  const { save, saving, error } = useSaveRecipe();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [complexity, setComplexity] = useState(2);
  const [kidFriendly, setKidFriendly] = useState(true);
  const [cuisine] = useState<string>(CUISINES[0]);
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [ingredientResults, setIngredientResults] = useState<CatalogItem[]>([]);
  const [ingredientRows, setIngredientRows] = useState<IngredientRow[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const latestSearch = useRef(0); // an older search can answer last

  async function searchIngredients(term: string) {
    const id = ++latestSearch.current;
    setIngredientSearch(term);
    setSearchError(null);
    if (term.trim().length < 1) {
      setIngredientResults([]);
      return;
    }
    try {
      const res = await apiClient.get("/catalog", { query: { search: term } });
      if (id === latestSearch.current) setIngredientResults(res.data ?? []);
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
      if (id !== latestSearch.current) return;
      setIngredientResults([]);
      setSearchError(OFFLINE_MESSAGE);
    }
  }

  function addIngredient(item: CatalogItem) {
    latestSearch.current++;
    setIngredientRows((rows) => [...rows, { catalogId: item.id, name: item.name, quantity: "" }]);
    setIngredientSearch("");
    setIngredientResults([]);
  }

  function handleSave() {
    void save({
      name,
      description: description || null,
      instructions: instructions || null,
      servings: 4,
      prepMinutes: 10,
      cookMinutes: 20,
      complexity,
      kidFriendly: kidFriendly ? 1 : 0,
      cuisine,
      foodGroups: [],
      tags: [],
      source: "user",
      components: [],
      ingredients: ingredientRows.map((row) => ({ catalogId: row.catalogId, quantity: row.quantity || null })),
    });
  }

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic">
      <View className="gap-4 p-4">
        <TextInput
          className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={THEME.light.mutedForeground}
          placeholder="Recipe name"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={THEME.light.mutedForeground}
          placeholder="Description"
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <View className="flex-row items-center gap-2">
          <Switch
            value={kidFriendly}
            onValueChange={setKidFriendly}
            trackColor={{ false: THEME.light.secondary, true: THEME.light.primary }}
            thumbColor={THEME.light.card}
          />
          <Text className="text-foreground">Kid-friendly</Text>
        </View>

        <View className="gap-1">
          <Text className="font-medium text-foreground">Complexity</Text>
          <View className="flex-row gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => setComplexity(n)}
                className={`h-9 w-9 items-center justify-center rounded-md border ${
                  complexity === n ? "border-primary bg-primary" : "border-border bg-card"
                }`}
                accessibilityRole="button"
                accessibilityLabel={`Complexity ${n}`}
              >
                <Text className={complexity === n ? "font-medium text-primary-foreground" : "text-foreground"}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="gap-1">
          <Text className="font-medium text-foreground">Ingredients</Text>
          <TextInput
            className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
            placeholderTextColor={THEME.light.mutedForeground}
            placeholder="Search ingredients"
            value={ingredientSearch}
            onChangeText={searchIngredients}
          />
          <ErrorMessage>{searchError}</ErrorMessage>
          {ingredientResults.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => addIngredient(item)}
              className="rounded-md border border-border bg-card px-3 py-1.5"
            >
              <Text className="text-foreground">{item.name}</Text>
            </Pressable>
          ))}
          {ingredientRows.map((row, index) => (
            <View key={index} className="flex-row items-center gap-2">
              <Text className="flex-1 text-foreground">{row.name}</Text>
              <TextInput
                className="w-32 rounded-md border border-input bg-card px-3 py-2 text-foreground"
                placeholderTextColor={THEME.light.mutedForeground}
                placeholder="Quantity"
                value={row.quantity}
                onChangeText={(value) =>
                  setIngredientRows((rows) => rows.map((r, i) => (i === index ? { ...r, quantity: value } : r)))
                }
              />
            </View>
          ))}
        </View>

        <TextInput
          className="min-h-[120px] rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={THEME.light.mutedForeground}
          placeholder="Instructions (markdown)"
          value={instructions}
          onChangeText={setInstructions}
          multiline
          textAlignVertical="top"
        />

        <ErrorMessage>{error}</ErrorMessage>
        <Pressable
          onPress={handleSave}
          disabled={saving || !name.trim()}
          accessibilityRole="button"
          className="min-h-[44px] items-center justify-center rounded-md bg-primary py-3 disabled:opacity-50"
        >
          <Text className="font-medium text-primary-foreground">{saving ? "Saving" : "Save recipe"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
