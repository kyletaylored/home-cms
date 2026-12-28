import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ScrollView, View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DEFAULT_MEMBER_COLOR, THEME, type Reward, type FamilyMember, type MemberBalance } from "@home-cms/shared";
import { apiClient } from "@/lib/api/client";
import { RedeemPinSheet } from "@/components/redeem-pin-sheet";
import { useMoney } from "@/lib/money";

function balanceFor(memberId: string, balances: MemberBalance[]): MemberBalance {
  return balances.find((b) => b.memberId === memberId) ?? { memberId, points: 0, currencyCents: 0 };
}

export default function RewardsScreen() {
  const money = useMoney();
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

  const sending = useRef(false);
  async function submitRedeem(pin: string): Promise<string | null> {
    if (!redeeming) return null;
    if (sending.current) return "Still waiting for the last one. Try again in a moment.";
    sending.current = true;
    const res = await apiClient
      .post("/rewards/{id}/redeem", {
        path: { id: redeeming.reward.id },
        body: { memberId: redeeming.memberId, pin },
      })
      .catch(() => null)
      .finally(() => (sending.current = false));
    if (!res) {
      // The server may have taken the points before the connection was lost.
      load().catch(() => {});
      return "No answer from the server. Check the balance before you try again.";
    }
    if (res.error) return res.error.message;
    setRedeeming(null);
    load();
    return null;
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted-foreground">Loading rewards</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="gap-6 p-4">
        <View className="gap-2">
          <Text className="text-sm font-medium text-muted-foreground">Balances</Text>
          <View className="flex-row flex-wrap gap-2">
            {members.map((member) => {
              const balance = balanceFor(member.id, balances);
              return (
                <View key={member.id} className="min-w-[140px] flex-1 gap-1 rounded-lg border border-border bg-card p-3">
                  <View className="flex-row items-center gap-2">
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }} />
                    <Text className="font-medium text-foreground">{member.name}</Text>
                  </View>
                  <Text className="text-xs text-muted-foreground">
                    {balance.points} pts · {money(balance.currencyCents)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-medium text-muted-foreground">Catalog</Text>
          <View className="gap-2">
            {rewards.map((reward) => (
              <View key={reward.id} className="gap-2 rounded-lg border border-border bg-card p-4">
                <View className="flex-row items-center gap-2">
                  <View className="h-9 w-9 items-center justify-center rounded-md bg-secondary">
                    {reward.icon ? (
                      <Text style={{ fontSize: 18 }}>{reward.icon}</Text>
                    ) : (
                      <Ionicons name="gift-outline" size={18} color={THEME.light.mutedForeground} />
                    )}
                  </View>
                  <Text className="flex-1 font-medium text-foreground">{reward.name}</Text>
                  <Text className="text-xs text-muted-foreground">
                    {reward.costType === "points" ? `${reward.cost} pts` : money(reward.cost)}
                  </Text>
                </View>
                {reward.description && <Text className="text-xs text-muted-foreground">{reward.description}</Text>}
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
                        className={`justify-center rounded-md px-3 py-2 ${affordable ? "bg-primary" : "bg-secondary"}`}
                        style={{ minHeight: 44 }}
                        accessibilityRole="button"
                        accessibilityLabel={`Redeem ${reward.name} for ${member.name}`}
                      >
                        <Text className={`text-xs font-medium ${affordable ? "text-primary-foreground" : "text-muted-foreground"}`}>
                          {member.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            {rewards.length === 0 && <Text className="text-muted-foreground">No rewards yet</Text>}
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
