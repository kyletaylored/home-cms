import { useEffect, useState } from "react";
import { Stack, SplashScreen, useRootNavigationState, useSegments } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useResetTo, type Section } from "@/lib/hooks/use-reset-to";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import "../global.css";

SplashScreen.preventAutoHideAsync();

/** The section to go to instead of the one on screen, or null to stay. */
function redirectFrom(section: string | undefined, signedIn: boolean, kidsModeOn: boolean): Section | null {
  // Open to a parent whose PIN can't be checked too: it needs a password.
  if (section === "connect") return null;
  if (!signedIn) return "connect";
  // Any other screen (after a restart, or from a link) leads back to Kids Mode while it is on.
  if (kidsModeOn) return section === "kids" ? null : "kids";
  return section === undefined ? "(tabs)" : null;
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const signedIn = useSignedIn((s) => s.signedIn);
  const kidsModeOn = useKidsMode((s) => s.on);
  const [section] = useSegments();
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const resetTo = useResetTo();
  const redirect = redirectFrom(section, signedIn, kidsModeOn);

  useEffect(() => {
    (async () => {
      await Promise.all([useSignedIn.getState().refresh(), useKidsMode.getState().restore()]);
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (navigationReady && redirect) resetTo(redirect);
  }, [navigationReady, redirect, resetTo]);

  // Kept up until the right screen is showing, so another one doesn't flash by first.
  const showing = ready && !redirect;
  useEffect(() => {
    if (showing) SplashScreen.hideAsync();
  }, [showing]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="connect" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="kids" options={{ presentation: "fullScreenModal" }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
