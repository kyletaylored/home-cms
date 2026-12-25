import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { View, Text, TextInput, Pressable } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";
import { CUISINES, DEFAULT_MEMBER_COLOR, THEME } from "@home-cms/shared";
import type { Recipe, FamilyMember } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { apiClient } from "@/lib/api/client";
import { useKidSession } from "@/lib/hooks/use-kid-session";

function currentWeekStart(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() + diff);
  return monday.toISOString().slice(0, 10);
}

export default function KidsBrowseScreen() {
  const router = useRouter();
  const { memberId, memberName, select } = useKidSession();
  const [kids, setKids] = useState<FamilyMember[]>([]);
  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const burstScale = useSharedValue(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (memberId) return;
    (async () => {
      const res = await apiClient.get("/family-members");
      setKids((res.data ?? []).filter((m) => m.isKid === 1));
    })();
  }, [memberId]);

  const loadRecipes = useCallback(async () => {
    const res = await apiClient.get("/recipes", {
      query: { limit: "50", kid_friendly: "1", search: search || undefined, cuisine: cuisine ?? undefined },
    });
    const items = res.data?.items ?? [];
    // Server only filters kid_friendly; hard-avoid ingredients still need
    // client-side filtering since there's no dedicated "safe for kids" flag.
    setRecipes(items.filter((r) => !(r.avoidanceFlags ?? []).some((f) => f.severity === "avoid")));
  }, [search, cuisine]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(loadRecipes, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [loadRecipes]);

  const burstStyle = useAnimatedStyle(() => ({
    transform: [{ scale: burstScale.value }],
    opacity: burstScale.value > 0 ? 1 : 0,
  }));

  async function pickRecipe(recipeId: string) {
    if (!memberId) return;
    burstScale.value = withSequence(withTiming(1.5, { duration: 200 }), withTiming(0, { duration: 300 }));
    await apiClient.post("/kids-picks", {
      body: { recipeId, memberId, weekStart: currentWeekStart() },
    });
    setToast("Added to your picks");
    setTimeout(() => setToast(null), 2000);
  }

  if (!memberId) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
        <Text className="text-2xl font-semibold text-foreground">Who&apos;s picking dinner?</Text>
        {kids.map((kid) => (
          <Pressable
            key={kid.id}
            onPress={() => select(kid.id, kid.name)}
            className="w-full max-w-xs items-center rounded-lg py-4"
            style={{ backgroundColor: kid.avatarColor ?? DEFAULT_MEMBER_COLOR, minHeight: 56 }}
            accessibilityRole="button"
          >
            <Text className="text-lg font-medium text-white">{kid.name}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <Text className="p-4 text-2xl font-semibold text-foreground">Hi {memberName}, what do you want for dinner?</Text>

      <TextInput
        className="mx-4 mb-2 rounded-md border border-input bg-card px-3 py-2 text-foreground"
        placeholderTextColor={THEME.light.mutedForeground}
        placeholder="Search"
        value={search}
        onChangeText={setSearch}
      />

      <View className="mb-2 flex-row flex-wrap gap-2 px-4">
        {CUISINES.slice(0, 8).map((c) => (
          <Pressable key={c} onPress={() => setCuisine(cuisine === c ? null : c)}>
            <View className={`rounded-md px-3 py-1.5 ${cuisine === c ? "bg-primary" : "bg-secondary"}`}>
              <Text className={cuisine === c ? "text-xs font-medium text-primary-foreground" : "text-xs text-foreground"}>{c}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <FlashList
        data={recipes}
        keyExtractor={(item) => item.id}
        estimatedItemSize={220}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
          <View className="mb-4">
            <RecipeCard recipe={item} size="featured" onPress={() => pickRecipe(item.id)} />
            <Pressable
              onPress={() => pickRecipe(item.id)}
              className="mt-2 items-center justify-center rounded-md bg-primary py-3"
              style={{ minHeight: 56 }}
              accessibilityRole="button"
              accessibilityLabel={`I want ${item.name}`}
            >
              <Text className="text-lg font-medium text-primary-foreground">I want this</Text>
            </Pressable>
          </View>
        )}
      />

      <Animated.View
        style={burstStyle}
        pointerEvents="none"
        className="absolute inset-0 items-center justify-center"
      >
        <Ionicons name="star" size={72} color={THEME.light.primary} />
      </Animated.View>

      {toast && (
        <View className="absolute bottom-24 w-full items-center">
          <View className="rounded-md bg-foreground px-4 py-2">
            <Text className="text-background">{toast}</Text>
          </View>
        </View>
      )}

      <View className="flex-row border-t border-border bg-card">
        <Pressable className="flex-1 items-center justify-center py-4" style={{ minHeight: 56 }}>
          <Text className="font-medium text-primary-text">Browse</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/kids/picks")}
          className="flex-1 items-center justify-center py-4"
          style={{ minHeight: 56 }}
        >
          <Text className="text-muted-foreground">My picks</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/kids/chores")}
          className="flex-1 items-center justify-center py-4"
          style={{ minHeight: 56 }}
        >
          <Text className="text-muted-foreground">Chores</Text>
        </Pressable>
      </View>
    </View>
  );
}
