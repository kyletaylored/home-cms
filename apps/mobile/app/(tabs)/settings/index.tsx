import { useEffect, useState } from "react";
import { ScrollView, View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import type { FamilyMember } from "@home-cms/shared";
import { apiClient, SECURE_STORE_KEYS } from "@/lib/api/client";

export default function SettingsScreen() {
  const router = useRouter();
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
    router.replace("/connect");
  }

  return (
    <ScrollView>
      <View className="gap-6 p-4">
        <View className="gap-2">
          <Text className="font-semibold">Connected server</Text>
          <Text className="text-gray-500">{serverUrl}</Text>
          <Pressable onPress={disconnect} className="items-center rounded-md border border-gray-300 py-2">
            <Text>Disconnect</Text>
          </Pressable>
        </View>

        <View className="gap-2">
          <Text className="font-semibold">Family members</Text>
          {members.map((member) => (
            <View key={member.id} className="flex-row items-center gap-2">
              <View
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: member.avatarColor ?? "#6366f1" }}
              />
              <Text>{member.name}</Text>
              {member.isKid === 1 && <Text className="text-xs text-gray-500">(kid)</Text>}
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
