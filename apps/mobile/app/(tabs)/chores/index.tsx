import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ScrollView, View, Text, Pressable } from "react-native";
import type { ChoreBoardItem } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import type { ApiData } from "@/lib/api/contract";

function rewardLabel(chore: ChoreBoardItem["chore"]): string {
  const parts: string[] = [];
  if (chore.pointsValue != null) parts.push(`${chore.pointsValue} pt`);
  if (chore.currencyValueCents != null) parts.push(`$${(chore.currencyValueCents / 100).toFixed(2)}`);
  return parts.join(" · ");
}

function ChoreCard({ item, onPress }: { item: ChoreBoardItem; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={item.done}
      accessibilityRole="button"
      accessibilityLabel={`${item.chore.name}${item.done ? ", done" : ""}`}
      accessibilityState={{ disabled: item.done }}
      className={`flex-row items-center gap-3 rounded-xl border border-gray-200 p-4 ${item.done ? "opacity-50" : ""}`}
      style={{ minHeight: 72 }}
    >
      <Text style={{ fontSize: 28 }}>{item.done ? "✅" : (item.chore.icon ?? "🧹")}</Text>
      <View className="flex-1">
        <Text className="font-semibold">{item.chore.name}</Text>
        <Text className="text-xs text-gray-500">{rewardLabel(item.chore)}</Text>
      </View>
    </Pressable>
  );
}

export default function ChoresScreen() {
  const [board, setBoard] = useState<ApiData<"get", "/chores/board"> | null>(null);
  const [pending, setPending] = useState<ChoreBoardItem | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await apiClient.get("/chores/board");
    if (res.data) setBoard(res.data);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function complete(item: ChoreBoardItem, memberId: string) {
    await apiClient.post("/chores/{id}/complete", { path: { id: item.chore.id }, body: { memberId } });
    setPending(null);
    load();
  }

  function handlePress(item: ChoreBoardItem) {
    if (item.memberId) {
      complete(item, item.memberId);
    } else {
      setPending(item);
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <Text className="text-gray-400">Loading chores...</Text>
      </View>
    );
  }

  const items = board?.items ?? [];
  const members = board?.members ?? [];
  const dueItems = items.filter((i) => i.due && !i.done);
  const doneItems = items.filter((i) => i.due && i.done);

  return (
    <ScrollView className="flex-1 bg-white">
      <View className="gap-6 p-4">
        {members.map((member) => {
          const memberItems = dueItems.filter((i) => i.memberId === member.id);
          if (memberItems.length === 0) return null;
          return (
            <View key={member.id} className="gap-2">
              <View className="flex-row items-center gap-2">
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: member.avatarColor ?? "#6366f1" }} />
                <Text className="text-sm font-semibold text-gray-500">{member.name}</Text>
              </View>
              <View className="gap-2">
                {memberItems.map((item) => (
                  <ChoreCard key={`${item.chore.id}-${item.memberId}`} item={item} onPress={() => handlePress(item)} />
                ))}
              </View>
            </View>
          );
        })}

        {dueItems.some((i) => !i.memberId) && (
          <View className="gap-2">
            <Text className="text-sm font-semibold text-gray-500">Anyone</Text>
            <View className="gap-2">
              {dueItems
                .filter((i) => !i.memberId)
                .map((item) => (
                  <ChoreCard key={item.chore.id} item={item} onPress={() => handlePress(item)} />
                ))}
            </View>
          </View>
        )}

        {doneItems.length > 0 && (
          <View className="gap-2">
            <Text className="text-sm font-semibold text-gray-500">Done today</Text>
            <View className="gap-2">
              {doneItems.map((item) => (
                <ChoreCard key={`${item.chore.id}-${item.memberId ?? "anyone"}`} item={item} onPress={() => {}} />
              ))}
            </View>
          </View>
        )}

        {dueItems.length === 0 && doneItems.length === 0 && (
          <Text className="text-center text-gray-400">Nothing due today.</Text>
        )}
      </View>

      {pending && (
        <View className="absolute inset-0 items-center justify-center bg-black/40 p-6">
          <View className="w-full max-w-sm gap-3 rounded-2xl bg-white p-6">
            <Text className="text-center text-lg font-semibold">Who did &quot;{pending.chore.name}&quot;?</Text>
            <View className="flex-row flex-wrap justify-center gap-2">
              {members.map((member) => (
                <Pressable
                  key={member.id}
                  onPress={() => complete(pending, member.id)}
                  className="items-center justify-center rounded-full px-4 py-3"
                  style={{ backgroundColor: member.avatarColor ?? "#6366f1", minHeight: 56, minWidth: 100 }}
                  accessibilityRole="button"
                >
                  <Text className="font-bold text-white">{member.name}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setPending(null)} className="items-center py-2" style={{ minHeight: 56, justifyContent: "center" }}>
              <Text className="text-gray-500">Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}
    </ScrollView>
  );
}
