import { useEffect, useState } from "react";
import { ScrollView, View, Text, Pressable } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { FamilyMember } from "@home-cms/shared";
import { MemberDot } from "@/components/member-dot";
import { NotificationChoices } from "@/components/notification-choices";
import { apiClient, SECURE_STORE_KEYS } from "@/lib/api/client";
import { useDisconnect } from "@/lib/hooks/use-disconnect";

export default function SettingsScreen() {
  const disconnect = useDisconnect();
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);

  useEffect(() => {
    (async () => {
      setServerUrl(await SecureStore.getItemAsync(SECURE_STORE_KEYS.SERVER_URL));
      const res = await apiClient.get("/family-members");
      setMembers(res.data ?? []);
    })();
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
