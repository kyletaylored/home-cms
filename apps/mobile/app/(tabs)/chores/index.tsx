import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ScrollView, View, Text, Pressable } from "react-native";
import { DEFAULT_MEMBER_COLOR, type ChoreBoardItem, type FamilyMember } from "@home-cms/shared";
import { ChoreTile } from "@/components/chore-tile";
import { MemberDot } from "@/components/member-dot";
import { apiClient } from "@/lib/api/client";
import type { ApiData } from "@/lib/api/contract";
import { useMoney } from "@/lib/money";

function rewardLabel(chore: ChoreBoardItem["chore"], money: (cents: number) => string): string {
  const parts: string[] = [];
  if (chore.pointsValue != null) parts.push(`${chore.pointsValue} pt`);
  if (chore.currencyValueCents != null) parts.push(money(chore.currencyValueCents));
  return parts.join(" · ");
}

function rotationLabel(item: ChoreBoardItem, members: FamilyMember[]): string | null {
  if (!item.rotationMode || item.rotationMode === "none") return null;
  const order = item.rotationMembers ?? [];
  if (order.length < 2 || !item.currentTurnMemberId) return null;
  const idx = order.indexOf(item.currentTurnMemberId);
  if (idx === -1) return "Taking turns";
  const nextId = order[(idx + 1) % order.length];
  const nextName = members.find((m) => m.id === nextId)?.name;
  return nextName ? `Taking turns · Next: ${nextName}` : "Taking turns";
}

function ChoreCard({
  item,
  members,
  money,
  onPress,
}: {
  item: ChoreBoardItem;
  members: FamilyMember[];
  money: (cents: number) => string;
  onPress: () => void;
}) {
  const turnText = rotationLabel(item, members);
  const owner = members.find((m) => m.id === item.memberId);
  const meta = item.done ? "text-muted-foreground" : "text-foreground";
  return (
    <ChoreTile
      item={item}
      color={owner ? (owner.avatarColor ?? DEFAULT_MEMBER_COLOR) : null}
      label={`${item.chore.name}${turnText ? `, ${turnText}` : ""}`}
      onPress={onPress}
    >
      <Text className={`text-sm ${meta}`}>{rewardLabel(item.chore, money)}</Text>
      {turnText ? <Text className={`text-xs ${meta}`}>{turnText}</Text> : null}
    </ChoreTile>
  );
}

export default function ChoresScreen() {
  const money = useMoney();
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
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted-foreground">Loading chores</Text>
      </View>
    );
  }

  const items = board?.items ?? [];
  const members = board?.members ?? [];
  const dueItems = items.filter((i) => i.due && !i.done);
  const doneItems = items.filter((i) => i.due && i.done);

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="gap-6 p-4">
        {members.map((member) => {
          const memberItems = dueItems.filter((i) => i.memberId === member.id);
          if (memberItems.length === 0) return null;
          return (
            <View key={member.id} className="gap-2">
              <View className="flex-row items-center gap-2">
                <MemberDot color={member.avatarColor} />
                <Text className="text-xl font-bold text-foreground">{member.name}</Text>
              </View>
              <View className="gap-2">
                {memberItems.map((item) => (
                  <ChoreCard key={`${item.chore.id}-${item.memberId}`} item={item} members={members} money={money} onPress={() => handlePress(item)} />
                ))}
              </View>
            </View>
          );
        })}

        {dueItems.some((i) => !i.memberId) && (
          <View className="gap-2">
            <Text className="text-xl font-bold text-foreground">Anyone</Text>
            <View className="gap-2">
              {dueItems
                .filter((i) => !i.memberId)
                .map((item) => (
                  <ChoreCard key={item.chore.id} item={item} members={members} money={money} onPress={() => handlePress(item)} />
                ))}
            </View>
          </View>
        )}

        {doneItems.length > 0 && (
          <View className="gap-2">
            <Text className="text-xl font-bold text-foreground">Done today</Text>
            <View className="gap-2">
              {doneItems.map((item) => (
                <ChoreCard key={`${item.chore.id}-${item.memberId ?? "anyone"}`} item={item} members={members} money={money} onPress={() => {}} />
              ))}
            </View>
          </View>
        )}

        {dueItems.length === 0 && doneItems.length === 0 && (
          <Text className="text-center text-muted-foreground">Nothing due today</Text>
        )}
      </View>

      {pending && (
        <View className="absolute inset-0 items-center justify-center bg-scrim p-6">
          <View className="w-full max-w-sm gap-3 rounded-lg bg-card p-6">
            <Text className="text-center text-xl font-bold text-foreground">Who did &quot;{pending.chore.name}&quot;?</Text>
            <View className="flex-row flex-wrap justify-center gap-2">
              {members.map((member) => (
                <Pressable
                  key={member.id}
                  onPress={() => complete(pending, member.id)}
                  className="items-center justify-center rounded-md px-4 py-3"
                  style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR, minHeight: 56, minWidth: 100 }}
                  accessibilityRole="button"
                >
                  <Text className="font-medium text-white">{member.name}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setPending(null)} className="items-center py-2" style={{ minHeight: 56, justifyContent: "center" }}>
              <Text className="text-muted-foreground">Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}
    </ScrollView>
  );
}
