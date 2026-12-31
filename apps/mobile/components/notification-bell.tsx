import { useCallback } from "react";
import { AppState, Pressable, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/components/theme-provider";
import { useNotifications } from "@/lib/hooks/use-notifications";

/** Opens the notifications. A dot shows that some are unread. Asks again each time a tab or the app opens. */
export function NotificationBell() {
  const router = useRouter();
  const { colors } = useTheme();
  const load = useNotifications((s) => s.load);
  const unread = useNotifications((s) => s.items?.some((item) => !item.readAt) ?? false);

  useFocusEffect(
    useCallback(() => {
      load();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") load();
      });
      return () => subscription.remove();
    }, [load]),
  );

  return (
    <Pressable
      onPress={() => router.push("/notifications")}
      accessibilityRole="button"
      accessibilityLabel={unread ? "Notifications, some unread" : "Notifications"}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name="notifications-outline" size={24} color={colors.primaryStrongForeground} />
      {unread && (
        <View
          testID="unread-dot"
          className="absolute rounded-full"
          style={{
            top: 7,
            right: 7,
            width: 14,
            height: 14,
            borderWidth: 2,
            borderColor: colors.primaryStrong,
            backgroundColor: colors.primaryStrongForeground,
          }}
        />
      )}
    </Pressable>
  );
}
