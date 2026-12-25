import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { View, Text, Pressable } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import type { KidsPickWithRecipe } from "@home-cms/shared";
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

export default function KidsPicksScreen() {
  const router = useRouter();
  const { memberId } = useKidSession();
  const [picks, setPicks] = useState<KidsPickWithRecipe[]>([]);

  const load = useCallback(async () => {
    const weekStart = currentWeekStart();
    const res = await apiClient.get("/kids-picks", { query: { week_start: weekStart } });
    const all = res.data ?? [];
    setPicks(memberId ? all.filter((p) => p.memberId === memberId) : all);
  }, [memberId]);

  useEffect(() => {
    load();
  }, [load]);

  async function removePick(id: string) {
    await apiClient.delete("/kids-picks/{id}", { path: { id } });
    load();
  }

  return (
    <View className="flex-1 bg-background">
      <Text className="p-4 text-2xl font-semibold text-foreground">Your picks this week</Text>

      <View className="flex-1 px-4">
        {picks.map((pick) => (
          <Swipeable
            key={pick.id}
            renderRightActions={() => (
              <Pressable
                onPress={() => removePick(pick.id)}
                className="items-center justify-center bg-destructive px-6"
                accessibilityRole="button"
                accessibilityLabel={`Remove ${pick.recipe?.name ?? "recipe"}`}
              >
                <Text className="font-medium text-destructive-foreground">Remove</Text>
              </Pressable>
            )}
          >
            <View className="flex-row items-center justify-between border-b border-border bg-background py-3">
              <View>
                <Text className="font-medium text-foreground">{pick.recipe?.name ?? "Recipe unavailable"}</Text>
                <Text className="text-xs text-muted-foreground">{pick.recipe?.cuisine}</Text>
              </View>
              <Text className="text-sm text-muted-foreground">★ {pick.recipe?.avgRating?.toFixed(1) ?? "—"}</Text>
            </View>
          </Swipeable>
        ))}
        {picks.length === 0 && <Text className="text-muted-foreground">No picks yet. Go browse</Text>}
      </View>

      <Pressable
        onPress={() => router.push("/(tabs)/planner")}
        className="m-4 items-center justify-center rounded-md bg-primary py-4"
        style={{ minHeight: 56 }}
        accessibilityRole="button"
      >
        <Text className="text-lg font-medium text-primary-foreground">Done</Text>
      </Pressable>
    </View>
  );
}
