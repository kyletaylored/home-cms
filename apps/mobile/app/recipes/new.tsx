import { useState } from "react";
import { ScrollView, View, Text, TextInput, Pressable, Switch } from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { CUISINES, THEME } from "@home-cms/shared";
import type { CatalogItem } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";

interface IngredientRow {
  catalogId: string;
  name: string;
  quantity: string;
}

export default function NewRecipeScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [complexity, setComplexity] = useState(2);
  const [kidFriendly, setKidFriendly] = useState(true);
  const [cuisine] = useState<string>(CUISINES[0]);
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [ingredientResults, setIngredientResults] = useState<CatalogItem[]>([]);
  const [ingredientRows, setIngredientRows] = useState<IngredientRow[]>([]);
  const [saving, setSaving] = useState(false);

  async function searchIngredients(term: string) {
    setIngredientSearch(term);
    if (term.trim().length < 1) {
      setIngredientResults([]);
      return;
    }
    const res = await apiClient.get("/catalog", { query: { search: term } });
    setIngredientResults(res.data ?? []);
  }

  function addIngredient(item: CatalogItem) {
    setIngredientRows((rows) => [...rows, { catalogId: item.id, name: item.name, quantity: "" }]);
    setIngredientSearch("");
    setIngredientResults([]);
  }

  async function handleSave() {
    setSaving(true);
    const res = await apiClient.post("/recipes", {
      body: {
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
      },
    });
    setSaving(false);
    // Someone who went back while it was saving stays where they are.
    if (res.data && navigation.isFocused()) router.replace(`/recipes/${res.data.id}`);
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

        <Pressable
          onPress={handleSave}
          disabled={saving || !name.trim()}
          className="items-center rounded-md bg-primary py-3 disabled:opacity-50"
        >
          <Text className="font-medium text-primary-foreground">{saving ? "Saving" : "Save recipe"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
