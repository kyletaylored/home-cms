import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";
import { DEFAULT_MEMBER_COLOR, THEME, type ChoreBoardItem, type FamilyMember } from "@home-cms/shared";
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
      <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
        <Text className="text-2xl font-semibold text-foreground">Who&apos;s doing chores?</Text>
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

  const myItems = items.filter((i) => i.due && (i.memberId === memberId || i.memberId === null));

  return (
    <View className="flex-1 bg-background">
      <Text className="p-4 text-2xl font-semibold text-foreground">Hi {memberName}, here are your chores</Text>

      <View className="flex-1 gap-2 px-4">
        {myItems.map((item) => (
          <Pressable
            key={`${item.chore.id}-${item.memberId ?? "anyone"}`}
            onPress={() => complete(item)}
            disabled={item.done}
            accessibilityRole="button"
            accessibilityLabel={`${item.chore.name}${item.done ? ", done" : ""}`}
            className={`flex-row items-center gap-3 rounded-lg border border-border bg-card p-4 ${item.done ? "opacity-50" : ""}`}
            style={{ minHeight: 72 }}
          >
            <View
              className={`h-10 w-10 items-center justify-center rounded-md ${
                item.done ? "bg-primary-light" : "bg-secondary"
              }`}
            >
              {item.done ? (
                <Ionicons name="checkmark" size={20} color={THEME.light.primaryText} />
              ) : item.chore.icon ? (
                <Text style={{ fontSize: 22 }}>{item.chore.icon}</Text>
              ) : (
                <Ionicons name="checkbox-outline" size={20} color={THEME.light.mutedForeground} />
              )}
            </View>
            <Text className={`flex-1 text-lg font-medium text-foreground ${item.done ? "line-through" : ""}`}>
              {item.chore.name}
            </Text>
          </Pressable>
        ))}
        {myItems.length === 0 && <Text className="text-muted-foreground">Nothing due today</Text>}
      </View>

      <Animated.View style={burstStyle} pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <Ionicons name="star" size={72} color={THEME.light.primary} />
      </Animated.View>

      <View className="flex-row border-t border-border bg-card">
        <Pressable
          onPress={() => router.push("/kids/browse")}
          className="flex-1 items-center justify-center py-4"
          style={{ minHeight: 56 }}
        >
          <Text className="text-muted-foreground">Browse</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/kids/picks")}
          className="flex-1 items-center justify-center py-4"
          style={{ minHeight: 56 }}
        >
          <Text className="text-muted-foreground">My picks</Text>
        </Pressable>
        <Pressable className="flex-1 items-center justify-center py-4" style={{ minHeight: 56 }}>
          <Text className="font-medium text-primary-text">Chores</Text>
        </Pressable>
      </View>
    </View>
  );
}
