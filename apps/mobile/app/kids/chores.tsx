import { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";
import { DEFAULT_MEMBER_COLOR, type ChoreBoardItem, type FamilyMember } from "@home-cms/shared";
import { useTheme } from "@/components/theme-provider";
import { ChoreTile } from "@/components/chore-tile";
import { KidsTabs } from "@/components/kids-tabs";
import { apiClient } from "@/lib/api/client";
import type { ApiData } from "@/lib/api/contract";
import { useKidSession } from "@/lib/hooks/use-kid-session";

export default function KidsChoresScreen() {
  const { colors } = useTheme();
  const { memberId, memberName, select } = useKidSession();
  const [kids, setKids] = useState<FamilyMember[]>([]);
  const [items, setItems] = useState<ChoreBoardItem[]>([]);
  const [members, setMembers] = useState<ApiData<"get", "/chores/board">["members"]>([]);
  const burstScale = useSharedValue(0);

  useEffect(() => {
    if (memberId) return;
    (async () => {
      const res = await apiClient.get("/family-members").catch(() => null);
      setKids((res?.data ?? []).filter((m) => m.isKid === 1));
    })();
  }, [memberId]);

  const load = useCallback(async () => {
    const res = await apiClient.get("/chores/board");
    setItems(res.data?.items ?? []);
    setMembers(res.data?.members ?? []);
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
        <Text className="text-2xl font-bold text-foreground">Who&apos;s doing chores?</Text>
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

  const myColor = members.find((m) => m.id === memberId)?.avatarColor ?? DEFAULT_MEMBER_COLOR;
  const myItems = items.filter((i) => i.due && (i.memberId === memberId || i.memberId === null));

  return (
    <View className="flex-1 bg-background">
      <Text className="p-4 text-2xl font-bold text-foreground">Hi {memberName}, here are your chores</Text>

      <View className="flex-1 gap-2 px-4">
        {myItems.map((item) => (
          <ChoreTile
            key={`${item.chore.id}-${item.memberId ?? "anyone"}`}
            item={item}
            color={item.memberId ? myColor : null}
            label={item.chore.name}
            onPress={() => complete(item)}
          />
        ))}
        {myItems.length === 0 && <Text className="text-muted-foreground">Nothing due today</Text>}
      </View>

      <Animated.View style={burstStyle} pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <Ionicons name="star" size={72} color={colors.primary} />
      </Animated.View>

      <KidsTabs current="chores" />
    </View>
  );
}
