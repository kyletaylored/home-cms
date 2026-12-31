import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, View } from "react-native";
import { NotificationBell } from "@/components/notification-bell";
import { useTheme } from "@/components/theme-provider";

export default function TabsLayout() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Tabs
      sceneContainerStyle={{ backgroundColor: colors.background }}
      screenOptions={{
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
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="recipes/index"
        options={{
          title: "Recipes",
          tabBarIcon: ({ color, size }) => <Ionicons name="book" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="shopping/index"
        options={{
          title: "Shopping",
          tabBarIcon: ({ color, size }) => <Ionicons name="cart" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="chores/index"
        options={{
          title: "Chores",
          tabBarIcon: ({ color, size }) => <Ionicons name="checkbox" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="rewards/index"
        options={{
          title: "Rewards",
          tabBarIcon: ({ color, size }) => <Ionicons name="gift" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Ionicons name="settings" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
