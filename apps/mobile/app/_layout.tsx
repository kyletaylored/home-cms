import { useEffect, useState } from "react";
import { Stack, Redirect, SplashScreen, useRootNavigationState, useSegments } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SECURE_STORE_KEYS } from "@/lib/api/client";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useResetTo } from "@/lib/hooks/use-reset-to";
import "../global.css";

SplashScreen.preventAutoHideAsync();

// While Kids Mode is on, any other screen (after a restart, or from a link) leads back to it. The sign-in screen stays
// open to a parent whose PIN can't be checked: it needs a password.
// Returns whether it is still on the way there.
function useStayInKidsMode(): boolean {
  const resetTo = useResetTo();
  const kidsModeOn = useKidsMode((s) => s.on);
  const [section] = useSegments();
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const outside = kidsModeOn && section !== "kids" && section !== "connect";

  useEffect(() => {
    if (navigationReady && outside) resetTo("kids");
  }, [navigationReady, outside, resetTo]);

  return outside;
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const returningToKidsMode = useStayInKidsMode();

  useEffect(() => {
    (async () => {
      const [serverUrl, accessToken] = await Promise.all([
        SecureStore.getItemAsync(SECURE_STORE_KEYS.SERVER_URL),
        SecureStore.getItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN),
        useKidsMode.getState().restore(),
      ]);
      setAuthenticated(Boolean(serverUrl && accessToken));
      setReady(true);
    })();
  }, []);

  // Kept up until Kids Mode is showing, so the main app doesn't flash by first.
  const showing = ready && !(authenticated && returningToKidsMode);
  useEffect(() => {
    if (showing) SplashScreen.hideAsync();
  }, [showing]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {!authenticated ? (
        <Redirect href="/connect" />
      ) : (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="connect" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="kids" options={{ presentation: "fullScreenModal" }} />
        </Stack>
      )}
    </GestureHandlerRootView>
  );
}
