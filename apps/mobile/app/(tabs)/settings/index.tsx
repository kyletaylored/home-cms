import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { ScrollView, View, Text, Pressable } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { FamilyMember } from "@home-cms/shared";
import { MemberDot } from "@/components/member-dot";
import { NotificationChoices } from "@/components/notification-choices";
import { apiClient, SECURE_STORE_KEYS } from "@/lib/api/client";
import { disconnect } from "@/lib/disconnect";

export default function SettingsScreen() {
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [manager, setManager] = useState(false);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      setServerUrl(await SecureStore.getItemAsync(SECURE_STORE_KEYS.SERVER_URL));
      const res = await apiClient.get("/family-members");
      setMembers(res.data ?? []);
    })();
    apiClient
      .get("/auth/me")
      .then((me) => setManager(me.data?.role === "admin" || me.data?.role === "family_manager"))
      .catch(() => {});
  }, []);

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="gap-6 p-4">
        <View className="gap-2 rounded-lg bg-card p-4">
          <Text className="font-medium text-foreground">Connected server</Text>
          <Text className="text-muted-foreground">{serverUrl}</Text>
          <Pressable onPress={disconnect} className="items-center rounded-md border border-input bg-card py-2">
            <Text className="text-foreground">Disconnect</Text>
          </Pressable>
        </View>

        {manager && (
          <View className="gap-2 rounded-lg bg-card p-4">
            <Text className="font-medium text-foreground">Kitchen screens</Text>
            <Text className="text-muted-foreground">Put Home CMS on a tablet, without signing in on it</Text>
            <Pressable
              onPress={() => router.push("/screens")}
              className="items-center justify-center rounded-md border border-input bg-card"
              style={{ minHeight: 44 }}
              accessibilityRole="button"
            >
              <Text className="text-foreground">Set up or remove a screen</Text>
            </Pressable>
          </View>
        )}

        <NotificationChoices />

        <View className="gap-2 rounded-lg bg-card p-4">
          <Text className="font-medium text-foreground">Family members</Text>
          {members.map((member) => (
            <View key={member.id} className="flex-row items-center gap-2">
              <MemberDot color={member.avatarColor} />
              <Text className="text-foreground">{member.name}</Text>
              {member.isKid === 1 && <Text className="text-xs text-muted-foreground">Kid</Text>}
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
