import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME, type MemberBalance, type Reward } from "@home-cms/shared";
import { ErrorMessage } from "@/components/error-message";
import { KidsTabs } from "@/components/kids-tabs";
import { RedeemPinSheet } from "@/components/redeem-pin-sheet";
import { apiClient } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { useMoney } from "@/lib/money";

// A child is holding the device, so this screen words each problem itself and never shows the server's own text.
function problemMessage(code: string): string {
  if (code === "FORBIDDEN") return "Incorrect PIN, try again";
  if (code === "PIN_LOCKED") return "Too many incorrect PIN attempts. Try again later.";
  return "That couldn't be redeemed. Check your points and try again.";
}

/** A child's own points, and what they can get for them. A parent confirms with the PIN. */
export default function KidsRewardsScreen() {
  const memberId = useChildLogin((s) => s.member?.id);
  const money = useMoney();
  const [rewards, setRewards] = useState<Reward[] | null>(null);
  const [balance, setBalance] = useState<MemberBalance | null>(null);
  const [redeeming, setRedeeming] = useState<Reward | null>(null);
  const [redeemed, setRedeemed] = useState<string | null>(null);
  const [unsure, setUnsure] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!memberId) return;
    const [rewardsRes, balanceRes] = await Promise.all([
      apiClient.get("/rewards").catch(() => null),
      apiClient.get("/family-members/{id}/balance", { path: { id: memberId } }).catch(() => null),
    ]);
    if (!rewardsRes?.data || !balanceRes?.data) {
      setBalance(null); // old points could be spent a second time
      setError("Your points couldn't be loaded. Try again later.");
      return;
    }
    setError(null);
    setRewards(rewardsRes.data.filter((reward) => reward.active));
    setBalance(balanceRes.data);
  }, [memberId]);

  useEffect(() => {
    load();
  }, [load]);

  const sending = useRef(false);
  async function redeem(pin: string): Promise<string | null> {
    const reward = redeeming;
    if (!reward || !memberId) return null;
    if (sending.current) return "Still waiting for the last one. Try again in a moment.";
    sending.current = true;
    const res = await apiClient
      .post("/rewards/{id}/redeem", { path: { id: reward.id }, body: { memberId, pin } })
      .catch(() => null)
      .finally(() => (sending.current = false));
    // Back to the list, which shows the points as they are now. Unless another reward has been opened meanwhile.
    const close = () => setRedeeming((open) => (open === reward ? null : open));
    if (!res) {
      // The points may have been taken before the connection was lost.
      setBalance(null);
      setUnsure(reward.name);
      close();
      await load();
      return null;
    }
    await load();
    if (res.error) return problemMessage(res.error.code);
    setRedeemed(reward.name);
    close();
    return null;
  }

  const points = (value: number) => `${value} ${value === 1 ? "point" : "points"}`;
  const amount = (reward: Reward, value: number) => (reward.costType === "points" ? points(value) : money(value));
  const hasMoney = balance !== null && (balance.currencyCents !== 0 || rewards?.some((r) => r.costType !== "points"));

  return (
    <View className="flex-1 bg-background">
      <Text className="p-4 text-2xl font-semibold text-foreground">
        {balance ? `You have ${points(balance.points)}${hasMoney ? ` and ${money(balance.currencyCents)}` : ""}` : "Rewards"}
      </Text>
      <View className="px-4">
        <ErrorMessage>{error}</ErrorMessage>
        {unsure && (
          <Text className="mb-2 text-lg text-foreground" accessibilityLiveRegion="polite">
            The server didn&apos;t answer, so {unsure} may already be yours. Check your points before you try again.
          </Text>
        )}
        {error && !balance && (
          <Pressable
            onPress={load}
            className="my-2 items-center justify-center rounded-md bg-secondary"
            style={{ minHeight: 56 }}
            accessibilityRole="button"
          >
            <Text className="font-medium text-foreground">Try again</Text>
          </Pressable>
        )}
        {redeemed && (
          <Text className="mb-2 text-lg text-primary-text" accessibilityLiveRegion="polite">
            {redeemed} is yours!
          </Text>
        )}
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-3 px-4 pb-4">
        {balance &&
          rewards?.map((reward) => {
            const available = reward.costType === "points" ? balance.points : balance.currencyCents;
            const missing = reward.cost - available;
            return (
              <View key={reward.id} className="gap-3 rounded-lg border border-border bg-card p-4">
                <View className="flex-row items-center gap-3">
                  <View className="h-12 w-12 items-center justify-center rounded-md bg-secondary">
                    {reward.icon ? (
                      <Text style={{ fontSize: 24 }}>{reward.icon}</Text>
                    ) : (
                      <Ionicons name="gift-outline" size={24} color={THEME.light.mutedForeground} />
                    )}
                  </View>
                  <View className="flex-1">
                    <Text className="text-lg font-medium text-foreground">{reward.name}</Text>
                    {reward.description && <Text className="text-muted-foreground">{reward.description}</Text>}
                    <Text className="text-muted-foreground">{amount(reward, reward.cost)}</Text>
                  </View>
                </View>
                {missing > 0 ? (
                  <Text className="text-foreground">{amount(reward, missing)} to go</Text>
                ) : (
                  <Pressable
                    onPress={() => {
                      setRedeemed(null);
                      setUnsure(null);
                      setRedeeming(reward);
                    }}
                    className="items-center justify-center rounded-md bg-primary"
                    style={{ minHeight: 56 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Get ${reward.name}`}
                  >
                    <Text className="text-lg font-medium text-primary-foreground">Get this</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        {rewards?.length === 0 && <Text className="text-muted-foreground">No rewards yet. Ask a parent to add some</Text>}
      </ScrollView>

      <KidsTabs current="rewards" />
      <RedeemPinSheet
        visible={redeeming !== null}
        title={`Get ${redeeming?.name ?? ""}`}
        hint="Ask a parent to enter the PIN"
        onSubmit={redeem}
        onClose={() => setRedeeming(null)}
      />
    </View>
  );
}
