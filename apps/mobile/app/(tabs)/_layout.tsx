import type { ComponentProps } from "react";
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, View, type ColorValue } from "react-native";
import { NotificationBell } from "@/components/notification-bell";
import { useTheme } from "@/components/theme-provider";

// The tab to open first. Without it, that is the first one by name.
export const unstable_settings = { anchor: "planner/index" };

const tabIcon = (name: ComponentProps<typeof Ionicons>["name"]) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} size={size} color={color as string} />;
  };

export default function TabsLayout() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primaryText,
        tabBarLabelStyle: { fontWeight: "600" },
        headerTitleStyle: { fontWeight: "700" },
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        headerStyle: {
          backgroundColor: colors.primaryStrong,
        },
        headerShadowVisible: false,
        headerTintColor: colors.primaryStrongForeground,
        headerRight: () => (
          <View style={{ flexDirection: "row", marginRight: 6 }}>
            <NotificationBell />
            <Pressable
              onPress={() => router.push("/polls")}
              accessibilityRole="button"
              accessibilityLabel="Polls"
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="bar-chart-outline" size={24} color={colors.primaryStrongForeground} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/kids/browse")}
              accessibilityRole="button"
              accessibilityLabel="Open kids mode"
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="happy-outline" size={24} color={colors.primaryStrongForeground} />
            </Pressable>
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="planner/index"
        options={{
          title: "Planner",
          tabBarIcon: tabIcon("calendar"),
        }}
      />
      <Tabs.Screen
        name="recipes/index"
        options={{
          title: "Recipes",
          tabBarIcon: tabIcon("book"),
        }}
      />
      <Tabs.Screen
        name="shopping/index"
        options={{
          title: "Shopping",
          tabBarIcon: tabIcon("cart"),
        }}
      />
      <Tabs.Screen
        name="chores/index"
        options={{
          title: "Chores",
          tabBarIcon: tabIcon("checkbox"),
        }}
      />
      <Tabs.Screen
        name="rewards/index"
        options={{
          title: "Rewards",
          tabBarIcon: tabIcon("gift"),
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          title: "Settings",
          tabBarIcon: tabIcon("settings"),
        }}
      />
    </Tabs>
  );
}
