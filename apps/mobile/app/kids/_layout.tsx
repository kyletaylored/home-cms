import { useState } from "react";
import { Stack } from "expo-router";
import { Pressable, Text } from "react-native";
import { THEME } from "@home-cms/shared";
import { PinExitSheet } from "@/components/pin-exit-sheet";

const t = THEME.light;

export default function KidsLayout() {
  const [exitOpen, setExitOpen] = useState(false);

  return (
    <>
      <Stack
        screenOptions={{
          headerBackVisible: false,
          gestureEnabled: false,
          headerStyle: { backgroundColor: t.card },
          headerShadowVisible: false,
          headerTintColor: t.foreground,
          headerRight: () => (
            <Pressable
              onPress={() => setExitOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Parent exit"
              style={{ minHeight: 56, minWidth: 56, justifyContent: "center", alignItems: "center" }}
            >
              <Text className="text-xs font-medium text-foreground">Parent exit</Text>
            </Pressable>
          ),
        }}
      >
        <Stack.Screen name="browse" options={{ title: "" }} />
        <Stack.Screen name="picks" options={{ title: "" }} />
        <Stack.Screen name="chores" options={{ title: "" }} />
      </Stack>
      <PinExitSheet visible={exitOpen} onClose={() => setExitOpen(false)} />
    </>
  );
}
