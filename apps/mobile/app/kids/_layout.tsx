import { useCallback, useState } from "react";
import { Stack, useFocusEffect } from "expo-router";
import { BackHandler, Pressable, Text } from "react-native";
import { THEME } from "@home-cms/shared";
import { PinExitSheet } from "@/components/pin-exit-sheet";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";

const t = THEME.light;

export default function KidsLayout() {
  const [exitOpen, setExitOpen] = useState(false);
  const enter = useKidsMode((s) => s.enter);
  const ownLogin = useChildLogin((s) => s.member !== null);
  const exitLabel = ownLogin ? "Sign out" : "Parent exit";

  // Android's back button would step out of Kids Mode into the app it was opened from, so it asks for the PIN instead.
  useFocusEffect(
    useCallback(() => {
      enter();
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        setExitOpen(true);
        return true;
      });
      return () => subscription.remove();
    }, [enter]),
  );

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
              accessibilityLabel={exitLabel}
              style={{ minHeight: 56, minWidth: 56, justifyContent: "center", alignItems: "center" }}
            >
              <Text className="text-xs font-medium text-foreground">{exitLabel}</Text>
            </Pressable>
          ),
        }}
      >
        <Stack.Screen name="browse" options={{ title: "" }} />
        <Stack.Screen name="picks" options={{ title: "" }} />
        <Stack.Screen name="chores" options={{ title: "" }} />
        <Stack.Screen name="lists" options={{ title: "" }} />
        <Stack.Screen name="rewards" options={{ title: "" }} />
      </Stack>
      <PinExitSheet visible={exitOpen} onClose={() => setExitOpen(false)} />
    </>
  );
}
