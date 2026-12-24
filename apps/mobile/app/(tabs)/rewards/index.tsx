import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ScrollView, View, Text, Pressable } from "react-native";
import type { Reward, FamilyMember, MemberBalance } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import { RedeemPinSheet } from "@/components/redeem-pin-sheet";

function balanceFor(memberId: string, balances: MemberBalance[]): MemberBalance {
  return balances.find((b) => b.memberId === memberId) ?? { memberId, points: 0, currencyCents: 0 };
}

export default function RewardsScreen() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [balances, setBalances] = useState<MemberBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState<{ reward: Reward; memberId: string } | null>(null);

  const load = useCallback(async () => {
    const [rewardsRes, membersRes] = await Promise.all([
      apiClient.get("/rewards"),
      apiClient.get("/family-members"),
    ]);
    const activeRewards = (rewardsRes.data ?? []).filter((r) => r.active);
    const allMembers = membersRes.data ?? [];
    setRewards(activeRewards);
    setMembers(allMembers);
    const balanceResults = await Promise.all(
      allMembers.map((m) => apiClient.get("/family-members/{id}/balance", { path: { id: m.id } })),
    );
    setBalances(balanceResults.map((r, i) => r.data ?? { memberId: allMembers[i].id, points: 0, currencyCents: 0 }));
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function submitRedeem(pin: string): Promise<boolean> {
    if (!redeeming) return false;
    const res = await apiClient.post("/rewards/{id}/redeem", {
      path: { id: redeeming.reward.id },
      body: { memberId: redeeming.memberId, pin },
    });
    if (res.error) return false;
    setRedeeming(null);
    load();
    return true;
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <Text className="text-gray-400">Loading rewards...</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-white">
      <View className="gap-6 p-4">
        <View className="gap-2">
          <Text className="text-sm font-semibold text-gray-500">Balances</Text>
          <View className="flex-row flex-wrap gap-2">
            {members.map((member) => {
              const balance = balanceFor(member.id, balances);
              return (
                <View key={member.id} className="min-w-[140px] flex-1 gap-1 rounded-xl border border-gray-200 p-3">
                  <View className="flex-row items-center gap-2">
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: member.avatarColor ?? "#6366f1" }} />
                    <Text className="font-semibold">{member.name}</Text>
                  </View>
                  <Text className="text-xs text-gray-500">
                    {balance.points} pts · ${(balance.currencyCents / 100).toFixed(2)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-semibold text-gray-500">Catalog</Text>
          <View className="gap-2">
            {rewards.map((reward) => (
              <View key={reward.id} className="gap-2 rounded-xl border border-gray-200 p-4">
                <View className="flex-row items-center gap-2">
                  <Text style={{ fontSize: 22 }}>{reward.icon ?? "🎁"}</Text>
                  <Text className="flex-1 font-semibold">{reward.name}</Text>
                  <Text className="text-xs text-gray-500">
                    {reward.costType === "points" ? `${reward.cost} pts` : `$${(reward.cost / 100).toFixed(2)}`}
                  </Text>
                </View>
                {reward.description && <Text className="text-xs text-gray-500">{reward.description}</Text>}
                <View className="flex-row flex-wrap gap-2">
                  {members.map((member) => {
                    const balance = balanceFor(member.id, balances);
                    const available = reward.costType === "points" ? balance.points : balance.currencyCents;
                    const affordable = available >= reward.cost;
                    return (
                      <Pressable
                        key={member.id}
                        disabled={!affordable}
                        onPress={() => setRedeeming({ reward, memberId: member.id })}
                        className={`rounded-full px-3 py-2 ${affordable ? "bg-primary" : "bg-gray-200"}`}
                        style={{ minHeight: 44 }}
                        accessibilityRole="button"
                        accessibilityLabel={`Redeem ${reward.name} for ${member.name}`}
                      >
                        <Text className={`text-xs font-semibold ${affordable ? "text-white" : "text-gray-400"}`}>
                          {member.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            {rewards.length === 0 && <Text className="text-gray-400">No rewards yet.</Text>}
          </View>
        </View>
      </View>

      <RedeemPinSheet
        visible={redeeming !== null}
        title={`Redeem ${redeeming?.reward.name ?? ""}`}
        onSubmit={submitRedeem}
        onClose={() => setRedeeming(null)}
      />
    </ScrollView>
  );
}
