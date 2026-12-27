import { useEffect, useState } from "react";
import { ScrollView, View, Text, Pressable } from "react-native";
import * as SecureStore from "expo-secure-store";
import { DEFAULT_MEMBER_COLOR, type FamilyMember } from "@home-cms/shared";
import { apiClient, SECURE_STORE_KEYS } from "@/lib/api/client";
import { cacheTimeZone } from "@/lib/cache/local-cache";
import { useResetTo } from "@/lib/hooks/use-reset-to";
import { useSignedIn } from "@/lib/hooks/use-signed-in";

export default function SettingsScreen() {
  const resetTo = useResetTo();
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);

  useEffect(() => {
    (async () => {
      setServerUrl(await SecureStore.getItemAsync(SECURE_STORE_KEYS.SERVER_URL));
      const res = await apiClient.get("/family-members");
      setMembers(res.data ?? []);
    })();
  }, []);

  async function disconnect() {
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.SERVER_URL);
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN);
    await cacheTimeZone(null);
    await useSignedIn.getState().refresh();
    resetTo("connect");
  }

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="gap-6 p-4">
        <View className="gap-2 rounded-lg border border-border bg-card p-4">
          <Text className="font-medium text-foreground">Connected server</Text>
          <Text className="text-muted-foreground">{serverUrl}</Text>
          <Pressable onPress={disconnect} className="items-center rounded-md border border-border bg-card py-2">
            <Text className="text-foreground">Disconnect</Text>
          </Pressable>
        </View>

        <View className="gap-2 rounded-lg border border-border bg-card p-4">
          <Text className="font-medium text-foreground">Family members</Text>
          {members.map((member) => (
            <View key={member.id} className="flex-row items-center gap-2">
              <View
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
              />
              <Text className="text-foreground">{member.name}</Text>
              {member.isKid === 1 && <Text className="text-xs text-muted-foreground">Kid</Text>}
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
