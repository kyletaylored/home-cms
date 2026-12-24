import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { View, Text, Pressable } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";
import type { ChoreBoardItem, FamilyMember } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import { useKidSession } from "@/lib/hooks/use-kid-session";

export default function KidsChoresScreen() {
  const router = useRouter();
  const { memberId, memberName, select } = useKidSession();
  const [kids, setKids] = useState<FamilyMember[]>([]);
  const [items, setItems] = useState<ChoreBoardItem[]>([]);
  const burstScale = useSharedValue(0);

  useEffect(() => {
    if (memberId) return;
    (async () => {
      const res = await apiClient.get("/family-members");
      setKids((res.data ?? []).filter((m) => m.isKid === 1));
    })();
  }, [memberId]);

  const load = useCallback(async () => {
    const res = await apiClient.get("/chores/board");
    setItems(res.data?.items ?? []);
  }, []);

  useEffect(() => {
    if (memberId) load();
  }, [memberId, load]);

  const burstStyle = useAnimatedStyle(() => ({
    transform: [{ scale: burstScale.value }],
    opacity: burstScale.value > 0 ? 1 : 0,
  }));

  async function complete(item: ChoreBoardItem) {
    if (!memberId) return;
    burstScale.value = withSequence(withTiming(1.5, { duration: 200 }), withTiming(0, { duration: 300 }));
    await apiClient.post("/chores/{id}/complete", { path: { id: item.chore.id }, body: { memberId } });
    load();
  }

  if (!memberId) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white p-6">
        <Text className="text-2xl font-bold">Who&apos;s doing chores?</Text>
        {kids.map((kid) => (
          <Pressable
            key={kid.id}
            onPress={() => select(kid.id, kid.name)}
            className="w-full max-w-xs items-center rounded-xl py-4"
            style={{ backgroundColor: kid.avatarColor ?? "#6366f1", minHeight: 56 }}
            accessibilityRole="button"
          >
            <Text className="text-lg font-bold text-white">{kid.name}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  const myItems = items.filter((i) => i.due && (i.memberId === memberId || i.memberId === null));

  return (
    <View className="flex-1 bg-white">
      <Text className="p-4 text-2xl font-bold">Hi {memberName}, here&apos;s your chores!</Text>

      <View className="flex-1 gap-2 px-4">
        {myItems.map((item) => (
          <Pressable
            key={`${item.chore.id}-${item.memberId ?? "anyone"}`}
            onPress={() => complete(item)}
            disabled={item.done}
            accessibilityRole="button"
            accessibilityLabel={`${item.chore.name}${item.done ? ", done" : ""}`}
            className={`flex-row items-center gap-3 rounded-xl border border-gray-200 p-4 ${item.done ? "opacity-50" : ""}`}
            style={{ minHeight: 72 }}
          >
            <Text style={{ fontSize: 28 }}>{item.done ? "✅" : (item.chore.icon ?? "🧹")}</Text>
            <Text className="flex-1 text-lg font-semibold">{item.chore.name}</Text>
          </Pressable>
        ))}
        {myItems.length === 0 && <Text className="text-gray-500">Nothing due today. 🎉</Text>}
      </View>

      <Animated.View style={burstStyle} pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <Text style={{ fontSize: 80 }}>⭐</Text>
      </Animated.View>

      <View className="flex-row border-t border-gray-200">
        <Pressable
          onPress={() => router.push("/kids/browse")}
          className="flex-1 items-center py-4"
          style={{ minHeight: 56 }}
        >
          <Text className="text-gray-500">Browse</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/kids/picks")}
          className="flex-1 items-center py-4"
          style={{ minHeight: 56 }}
        >
          <Text className="text-gray-500">My Picks</Text>
        </Pressable>
        <Pressable className="flex-1 items-center py-4" style={{ minHeight: 56 }}>
          <Text className="font-bold text-primary">Chores</Text>
        </Pressable>
      </View>
    </View>
  );
}
