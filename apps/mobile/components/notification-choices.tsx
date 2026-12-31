import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import type { NotificationChoice } from "@home-cms/shared";
import { Switch } from "@/components/switch";
import { apiClient } from "@/lib/api/client";

/** A switch for each kind of notification the signed-in person can get. Shows nothing on a server without them. */
export function NotificationChoices() {
  const [choices, setChoices] = useState<NotificationChoice[]>([]);

  useEffect(() => {
    apiClient
      .get("/notifications/preferences")
      .then((res) => setChoices(res.data ?? []))
      .catch(() => {});
  }, []);

  const show = (type: string, enabled: boolean) =>
    setChoices((all) => all.map((choice) => (choice.type === type ? { ...choice, enabled } : choice)));

  async function change(type: string, enabled: boolean) {
    show(type, enabled);
    // The kinds come from the server, so this can be one that was added after this app was built.
    const body = { type, enabled } as Parameters<typeof apiClient.put<"/notifications/preferences">>[1]["body"];
    const res = await apiClient.put("/notifications/preferences", { body }).catch(() => null);
    if (res?.data) return;
    show(type, !enabled);
    Alert.alert("Your choice couldn't be saved", "Try again later.");
  }

  if (choices.length === 0) return null;
  return (
    <View className="gap-1 rounded-lg bg-card p-4">
      <Text className="font-medium text-foreground">Notifications</Text>
      {choices.map(({ type, label, description, enabled }) => (
        <View key={type} className="flex-row items-center gap-3 py-2">
          <View className="flex-1">
            <Text className="text-foreground">{label}</Text>
            <Text className="text-sm text-muted-foreground">{description}</Text>
          </View>
          <Switch value={enabled} onValueChange={(on) => void change(type, on)} accessibilityLabel={label} accessibilityHint={description} />
        </View>
      ))}
    </View>
  );
}
