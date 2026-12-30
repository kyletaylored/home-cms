import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ScrollView, View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DEFAULT_MEMBER_COLOR, memberTint, type Reward, type FamilyMember, type MemberBalance } from "@home-cms/shared";
import { MemberDot } from "@/components/member-dot";
import { useTheme } from "@/components/theme-provider";
import { apiClient } from "@/lib/api/client";
import { ErrorMessage } from "@/components/error-message";
import { redeemProblem, RedeemPinSheet } from "@/components/redeem-pin-sheet";
import { useMoney } from "@/lib/money";

function balanceFor(memberId: string, balances: MemberBalance[]): MemberBalance {
  return balances.find((b) => b.memberId === memberId) ?? { memberId, points: 0, currencyCents: 0 };
}

export default function RewardsScreen() {
  const { colors, mode } = useTheme();
  const money = useMoney();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [balances, setBalances] = useState<MemberBalance[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState<{ reward: Reward; memberId: string } | null>(null);
  const [unsure, setUnsure] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const latestLoad = useRef(0);
  const load = useCallback(async () => {
    const current = ++latestLoad.current;
    const [rewardsRes, membersRes] = await Promise.all([
      apiClient.get("/rewards").catch(() => null),
      apiClient.get("/family-members").catch(() => null),
    ]);
    const allMembers = membersRes?.data ?? [];
    const loaded = (
      await Promise.all(
        allMembers.map((m) => apiClient.get("/family-members/{id}/balance", { path: { id: m.id } }).catch(() => null)),
      )
    ).flatMap((res) => res?.data ?? []);
    // An answer that a newer load has overtaken may hold balances from before a redemption.
    if (current !== latestLoad.current) return;
    setLoading(false);
    if (!rewardsRes?.data || !membersRes?.data || loaded.length < allMembers.length) {
      setBalances(null); // old balances could be spent a second time
      setError("The balances couldn't be loaded. Try again later.");
      return;
    }
    setError(null);
    setRewards(rewardsRes.data.filter((r) => r.active));
    setMembers(allMembers);
    setBalances(loaded);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const sending = useRef(false);
  async function submitRedeem(pin: string): Promise<string | null> {
    const current = redeeming;
    if (!current) return null;
    if (sending.current) return "Still waiting for the last one. Try again in a moment.";
    sending.current = true;
    const res = await apiClient
      .post("/rewards/{id}/redeem", {
        path: { id: current.reward.id },
        body: { memberId: current.memberId, pin },
      })
      .catch(() => null);
    // Also closes a pad that was cancelled and opened again for the same reward and person while this was on its way:
    // confirming that one would pay twice. A pad for anything else stays open.
    const close = () =>
      setRedeeming((open) =>
        open?.reward.id === current.reward.id && open.memberId === current.memberId ? null : open,
      );
    if (!res) {
      // The server may have taken the points before the connection was lost.
      setBalances(null);
      setUnsure(current.reward.name);
      close();
    }
    await load();
    sending.current = false; // not before the balances are up to date
    if (res?.error) return redeemProblem(res.error.code, "the balance");
    close();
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
        {(error || unsure) && (
          <View className="gap-2">
            <ErrorMessage>{error}</ErrorMessage>
            {unsure && (
              <Text className="text-foreground" accessibilityLiveRegion="polite">
                The server didn&apos;t answer, so {unsure} may already be redeemed. Check the balance before you try again.
              </Text>
            )}
            {error && (
              <Pressable
                onPress={load}
                className="items-center justify-center rounded-md bg-secondary"
                style={{ minHeight: 44 }}
                accessibilityRole="button"
              >
                <Text className="font-medium text-foreground">Try again</Text>
              </Pressable>
            )}
          </View>
        )}

        {balances && (
          <View className="gap-2">
            <Text className="text-xl font-bold text-foreground">Balances</Text>
            <View className="flex-row flex-wrap gap-2">
              {members.map((member) => {
                const balance = balanceFor(member.id, balances);
                return (
                  <View
                    key={member.id}
                    className="min-w-[140px] flex-1 gap-1 rounded-lg p-3"
                    style={{ backgroundColor: memberTint(member.avatarColor ?? DEFAULT_MEMBER_COLOR, colors.card, mode) }}
                  >
                    <View className="flex-row items-center gap-2">
                      <MemberDot color={member.avatarColor} />
                      <Text className="font-medium text-foreground">{member.name}</Text>
                    </View>
                    <Text className="text-2xl font-bold text-foreground">{balance.points} pts</Text>
                    <Text className="text-sm text-foreground">{money(balance.currencyCents)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <View className="gap-2">
          <Text className="text-xl font-bold text-foreground">Catalog</Text>
          <View className="gap-2">
            {rewards.map((reward) => (
              <View key={reward.id} className="gap-2 rounded-lg bg-card p-4">
                <View className="flex-row items-center gap-2">
                  <View className="h-9 w-9 items-center justify-center rounded-md bg-secondary">
                    {reward.icon ? (
                      <Text style={{ fontSize: 18 }}>{reward.icon}</Text>
                    ) : (
                      <Ionicons name="gift-outline" size={18} color={colors.mutedForeground} />
                    )}
                  </View>
                  <Text className="flex-1 text-lg font-semibold text-foreground">{reward.name}</Text>
                  <Text className="text-xs text-muted-foreground">
                    {reward.costType === "points" ? `${reward.cost} pts` : money(reward.cost)}
                  </Text>
                </View>
                {reward.description && <Text className="text-xs text-muted-foreground">{reward.description}</Text>}
                <View className="flex-row flex-wrap gap-2">
                  {balances &&
                    members.map((member) => {
                      const balance = balanceFor(member.id, balances);
                      const available = reward.costType === "points" ? balance.points : balance.currencyCents;
                      const affordable = available >= reward.cost;
                      return (
                        <Pressable
                          key={member.id}
                          disabled={!affordable}
                          onPress={() => {
                            setUnsure(null);
                            setRedeeming({ reward, memberId: member.id });
                          }}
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
            {!error && rewards.length === 0 && <Text className="text-muted-foreground">No rewards yet</Text>}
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
